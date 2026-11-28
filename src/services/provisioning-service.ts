import { randomUUID } from "node:crypto";

import {
  insertOrderEvent,
  type Order,
} from "../db/repositories/order-repository";
import {
  countUnfinishedMailboxes,
  lockNextClaimableOrder,
  type MailboxOutcome,
  markClaimed,
  releaseOrder,
  renewLease,
  selectUnfinishedMailboxes,
  updateMailbox,
} from "../db/repositories/provisioning-repository";
import type { Database } from "../db/types";
import { assertTransition } from "../domain/order-status";
import {
  type MailboxProvider,
  ProviderError,
  type ProviderRegistry,
} from "../providers/mailbox-provider";

export type ProvisioningOptions = {
  /** How long a silent worker keeps an order before another may take it. */
  readonly leaseMs: number;
  /** Provider calls running at once for one order. */
  readonly concurrency: number;
};

export const DEFAULT_PROVISIONING_OPTIONS: ProvisioningOptions = {
  leaseMs: 30_000,
  concurrency: 5,
};

export type ProcessResult =
  | { readonly outcome: "idle" }
  /** Another worker took the order over, so nothing more was written. */
  | { readonly outcome: "lost"; readonly orderId: string }
  | { readonly outcome: "ACTIVE" | "FAILED"; readonly orderId: string };

type Claim = { readonly order: Order; readonly token: string };

/** Takes one order, if any, and moves it to PROVISIONING in one transaction. */
export async function claimNextOrder(
  database: Database,
  leaseMs: number,
): Promise<Claim | undefined> {
  return database.transaction(async (tx) => {
    const order = await lockNextClaimableOrder(tx);
    if (!order) {
      return undefined;
    }
    // A reclaimed order is already PROVISIONING, so its status does not change.
    const reclaimed = order.status === "PROVISIONING";
    if (!reclaimed) {
      assertTransition(order.status, "PROVISIONING", "WORKER");
    }

    const token = randomUUID();
    await markClaimed(tx, order.id, token, leaseMs);
    await insertOrderEvent(tx, {
      orderId: order.id,
      fromStatus: order.status,
      toStatus: "PROVISIONING",
      actorId: null,
      message: reclaimed
        ? "Taken over after the previous worker stopped responding."
        : "Provisioning started.",
    });
    return { order, token };
  });
}

/**
 * Creates the order's remaining mailboxes and records the result. Every write
 * checks the claim token, so a worker that lost its claim changes nothing.
 */
export async function provisionClaimedOrder(
  database: Database,
  providers: ProviderRegistry,
  { order, token }: Claim,
  options: ProvisioningOptions = DEFAULT_PROVISIONING_OPTIONS,
): Promise<ProcessResult> {
  const lost: ProcessResult = { outcome: "lost", orderId: order.id };
  let owned = true;

  // Keeps the claim alive while provider calls are slow.
  const heartbeat = setInterval(() => {
    renewLease(database, order.id, token, options.leaseMs).then(
      (renewed) => {
        owned &&= renewed;
      },
      // The next beat tries again. If none succeed, the lease runs out.
      (error: unknown) => console.error("Could not renew a lease.", error),
    );
  }, options.leaseMs / 3);

  try {
    const provider = providers[order.provider];
    const pending = await selectUnfinishedMailboxes(database, order.id);

    await runLimited(pending, options.concurrency, async (mailbox) => {
      if (!owned) {
        return;
      }
      const outcome = await callProvider(provider, mailbox.address);
      // Saved one by one, so progress survives a crash.
      await database.transaction(async (tx) => {
        if (await renewLease(tx, order.id, token, options.leaseMs)) {
          await updateMailbox(tx, mailbox.id, outcome);
        } else {
          owned = false;
        }
      });
    });

    if (!owned) {
      return lost;
    }

    return await database.transaction(async (tx) => {
      // Locks the order first, so the mailbox count cannot change under us.
      if (!(await renewLease(tx, order.id, token, options.leaseMs))) {
        return lost;
      }
      const failed = await countUnfinishedMailboxes(tx, order.id);
      const status = failed === 0 ? "ACTIVE" : "FAILED";
      assertTransition("PROVISIONING", status, "WORKER");

      await releaseOrder(tx, order.id, token, status);
      await insertOrderEvent(tx, {
        orderId: order.id,
        fromStatus: "PROVISIONING",
        toStatus: status,
        actorId: null,
        message:
          failed === 0
            ? "All mailboxes created."
            : `${failed} of ${order.mailboxCount} mailboxes failed.`,
      });
      return { outcome: status, orderId: order.id };
    });
  } finally {
    clearInterval(heartbeat);
  }
}

export async function processNextOrder(
  database: Database,
  providers: ProviderRegistry,
  options: ProvisioningOptions = DEFAULT_PROVISIONING_OPTIONS,
): Promise<ProcessResult> {
  const claim = await claimNextOrder(database, options.leaseMs);
  if (!claim) {
    return { outcome: "idle" };
  }
  return provisionClaimedOrder(database, providers, claim, options);
}

async function callProvider(
  provider: MailboxProvider,
  address: string,
): Promise<MailboxOutcome> {
  try {
    const { externalId } = await provider.createMailbox(address);
    return { status: "ACTIVE", externalId };
  } catch (error) {
    if (error instanceof ProviderError) {
      return { status: "FAILED", error: error.message };
    }
    // Unexpected details stay in the worker log.
    console.error(`Provider call for ${address} crashed.`, error);
    return { status: "FAILED", error: "Unexpected provider error." };
  }
}

/** Runs the task for every item, at most `limit` at a time. */
async function runLimited<T>(
  items: readonly T[],
  limit: number,
  task: (item: T) => Promise<void>,
): Promise<void> {
  const queue = items.values();
  const lanes = Array.from({ length: limit }, async () => {
    for (const item of queue) {
      await task(item);
    }
  });
  // Waits for every lane, so nothing is still running after this returns.
  const failed = (await Promise.allSettled(lanes)).find(
    (result) => result.status === "rejected",
  );
  if (failed) {
    throw failed.reason;
  }
}
