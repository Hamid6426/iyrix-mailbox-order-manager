import { and, asc, eq, lt, ne, or, sql } from "drizzle-orm";

import { mailboxes, orders } from "@/db/schema";
import type { Database, Transaction } from "@/db/types";
import type { OrderStatus } from "@/lib/order-status";
import type { Order } from "@/repositories/order-repository";

// Lease times use the database clock, so workers on different machines agree.
function leaseEnd(leaseMs: number) {
  return sql`now() + make_interval(secs => ${leaseMs / 1000})`;
}

/** Matches the order only while this claim still owns it. */
function ownedBy(orderId: string, claimToken: string) {
  return and(eq(orders.id, orderId), eq(orders.claimToken, claimToken));
}

/**
 * Locks the oldest order that is waiting, or whose worker stopped renewing its
 * lease. Rows locked by other workers are skipped, so two never get the same.
 */
export async function lockNextClaimableOrder(
  tx: Transaction,
): Promise<Order | undefined> {
  const [found] = await tx
    .select()
    .from(orders)
    .where(
      or(
        eq(orders.status, "PENDING"),
        and(
          eq(orders.status, "PROVISIONING"),
          lt(orders.leaseExpiresAt, sql`now()`),
        ),
      ),
    )
    .orderBy(asc(orders.createdAt), asc(orders.id))
    .limit(1)
    .for("update", { skipLocked: true });
  return found;
}

export async function markClaimed(
  tx: Transaction,
  orderId: string,
  claimToken: string,
  leaseMs: number,
): Promise<void> {
  await tx
    .update(orders)
    .set({
      status: "PROVISIONING",
      claimToken,
      leaseExpiresAt: leaseEnd(leaseMs),
    })
    .where(eq(orders.id, orderId));
}

/**
 * Extends the lease and locks the order row until the transaction ends.
 * Returns false when another worker has taken the order over.
 */
export async function renewLease(
  database: Database | Transaction,
  orderId: string,
  claimToken: string,
  leaseMs: number,
): Promise<boolean> {
  const renewed = await database
    .update(orders)
    .set({ leaseExpiresAt: leaseEnd(leaseMs) })
    .where(ownedBy(orderId, claimToken))
    .returning({ id: orders.id });
  return renewed.length > 0;
}

/** Mailboxes that still need a provider call. */
export async function selectUnfinishedMailboxes(
  database: Database,
  orderId: string,
): Promise<{ id: string; address: string }[]> {
  return database
    .select({ id: mailboxes.id, address: mailboxes.address })
    .from(mailboxes)
    .where(and(eq(mailboxes.orderId, orderId), ne(mailboxes.status, "ACTIVE")))
    .orderBy(asc(mailboxes.address));
}

export type MailboxOutcome =
  | { readonly status: "ACTIVE"; readonly externalId: string }
  | { readonly status: "FAILED"; readonly error: string };

export async function updateMailbox(
  tx: Transaction,
  mailboxId: string,
  outcome: MailboxOutcome,
): Promise<void> {
  await tx
    .update(mailboxes)
    .set({ error: null, ...outcome })
    .where(eq(mailboxes.id, mailboxId));
}

export async function countUnfinishedMailboxes(
  tx: Transaction,
  orderId: string,
): Promise<number> {
  return tx.$count(
    mailboxes,
    and(eq(mailboxes.orderId, orderId), ne(mailboxes.status, "ACTIVE")),
  );
}

/** Ends the claim with a final status. False when the claim was lost. */
export async function releaseOrder(
  tx: Transaction,
  orderId: string,
  claimToken: string,
  status: OrderStatus,
): Promise<boolean> {
  const released = await tx
    .update(orders)
    .set({ status, claimToken: null, leaseExpiresAt: null })
    .where(ownedBy(orderId, claimToken))
    .returning({ id: orders.id });
  return released.length > 0;
}
