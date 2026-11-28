import { setTimeout as sleep } from "node:timers/promises";

import { asc, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { mailboxes, orderEvents, orders, users } from "../../src/db/schema";
import type { CurrentUser } from "../../src/domain/user";
import {
  ProviderError,
  type ProviderRegistry,
} from "../../src/providers/mailbox-provider";
import { retryOrder } from "../../src/services/admin-order-service";
import { createOrder } from "../../src/services/order-service";
import {
  claimNextOrder,
  processNextOrder,
  provisionClaimedOrder,
} from "../../src/services/provisioning-service";
import { getTestDbCredentials } from "./test-database";

const pool = new Pool(getTestDbCredentials());
const db = drizzle({ client: pool });

const options = { leaseMs: 30_000, concurrency: 3 };

/** Records every call. `fails` decides which addresses are refused. */
function fakeProviders(
  fails: (address: string) => boolean = () => false,
  delayMs = 0,
) {
  const calls: string[] = [];
  const create = async (address: string) => {
    calls.push(address);
    await sleep(delayMs);
    if (fails(address)) throw new ProviderError("Refused.");
    return { externalId: `id-${address}` };
  };
  const providers: ProviderRegistry = {
    GOOGLE: { name: "GOOGLE", createMailbox: create },
    MICROSOFT: { name: "MICROSOFT", createMailbox: create },
  };
  return { providers, calls };
}

async function addUser(role: CurrentUser["role"]): Promise<CurrentUser> {
  const [user] = await db
    .insert(users)
    .values({
      email: `${role}@test.local`.toLowerCase(),
      passwordHash: "x",
      role,
    })
    .returning({ id: users.id, role: users.role });
  if (!user) throw new Error("User was not created.");
  return user;
}

describe("provisioning", () => {
  let customer: CurrentUser;

  async function addOrder(domain: string, mailboxCount = 3) {
    const { order } = await createOrder(db, customer, {
      domain,
      provider: "google",
      mailboxCount,
      idempotencyKey: domain,
    });
    return order;
  }

  async function orderState(orderId: string) {
    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, orderId));
    const boxes = await db
      .select()
      .from(mailboxes)
      .where(eq(mailboxes.orderId, orderId))
      .orderBy(asc(mailboxes.address));
    const events = await db
      .select()
      .from(orderEvents)
      .where(eq(orderEvents.orderId, orderId))
      .orderBy(asc(orderEvents.id));
    return { order, boxes, changes: events.map((e) => e.toStatus) };
  }

  /** Makes the current lease look abandoned. */
  function expireLeases() {
    return db.execute(
      sql`update ${orders} set lease_expires_at = now() - interval '1 second' where status = 'PROVISIONING'`,
    );
  }

  beforeEach(async () => {
    // Only ever runs against the *_test database.
    await db.execute(
      sql`truncate ${orderEvents}, ${mailboxes}, ${orders}, ${users} restart identity`,
    );
    customer = await addUser("CUSTOMER");
  });

  afterAll(() => pool.end());

  it("does nothing when no order is waiting", async () => {
    const { providers } = fakeProviders();

    expect(await processNextOrder(db, providers, options)).toEqual({
      outcome: "idle",
    });
  });

  it("activates an order when every mailbox is created", async () => {
    const { id } = await addOrder("ok.com");
    const { providers } = fakeProviders();

    const result = await processNextOrder(db, providers, options);

    expect(result).toEqual({ outcome: "ACTIVE", orderId: id });
    const { order, boxes, changes } = await orderState(id);
    expect(order).toMatchObject({
      status: "ACTIVE",
      claimToken: null,
      leaseExpiresAt: null,
    });
    expect(boxes.map((m) => [m.status, m.externalId, m.error])).toEqual(
      boxes.map((m) => ["ACTIVE", `id-${m.address}`, null]),
    );
    expect(changes).toEqual(["PENDING", "PROVISIONING", "ACTIVE"]);
  });

  it("fails an order when any mailbox fails, keeping the others", async () => {
    const { id } = await addOrder("partly.com");
    const { providers } = fakeProviders((a) => a.startsWith("mailbox02"));

    const result = await processNextOrder(db, providers, options);

    expect(result.outcome).toBe("FAILED");
    const { order, boxes, changes } = await orderState(id);
    expect(order?.status).toBe("FAILED");
    expect(boxes.map((m) => [m.status, m.error])).toEqual([
      ["ACTIVE", null],
      ["FAILED", "Refused."],
      ["ACTIVE", null],
    ]);
    expect(changes).toEqual(["PENDING", "PROVISIONING", "FAILED"]);
  });

  it("only repeats the failed mailboxes after an admin retry", async () => {
    const { id } = await addOrder("retry.com");
    const first = fakeProviders((a) => a.startsWith("mailbox02"));
    await processNextOrder(db, first.providers, options);

    await retryOrder(db, await addUser("ADMIN"), id);
    const second = fakeProviders();
    const result = await processNextOrder(db, second.providers, options);

    expect(result.outcome).toBe("ACTIVE");
    expect(second.calls).toEqual(["mailbox02@retry.com"]);
  });

  it("never processes an order twice when workers run together", async () => {
    const ids: string[] = [];
    for (let i = 0; i < 8; i++) {
      ids.push((await addOrder(`parallel${i}.com`, 2)).id);
    }
    const { providers, calls } = fakeProviders(() => false, 20);

    async function drain() {
      const done: string[] = [];
      for (;;) {
        const result = await processNextOrder(db, providers, options);
        if (result.outcome === "idle") return done;
        done.push(result.orderId);
      }
    }
    const processed = (
      await Promise.all([drain(), drain(), drain(), drain()])
    ).flat();

    expect(processed.toSorted()).toEqual(ids.toSorted());
    expect(calls).toHaveLength(16);
    expect(new Set(calls).size).toBe(16);
    expect(await db.$count(orderEvents)).toBe(8 * 3);
  });

  it("gives one order to only one of many simultaneous claims", async () => {
    await addOrder("single.com");

    const claims = await Promise.all(
      Array.from({ length: 8 }, () => claimNextOrder(db, options.leaseMs)),
    );

    expect(claims.filter(Boolean)).toHaveLength(1);
  });

  it("leaves an order alone while its lease is valid", async () => {
    await addOrder("held.com");
    await claimNextOrder(db, options.leaseMs);

    expect(await claimNextOrder(db, options.leaseMs)).toBeUndefined();
  });

  it("takes over an order whose worker stopped", async () => {
    const { id } = await addOrder("crashed.com");
    await claimNextOrder(db, options.leaseMs);
    await expireLeases();

    const result = await processNextOrder(
      db,
      fakeProviders().providers,
      options,
    );

    expect(result).toEqual({ outcome: "ACTIVE", orderId: id });
    expect((await orderState(id)).changes).toEqual([
      "PENDING",
      "PROVISIONING",
      "PROVISIONING",
      "ACTIVE",
    ]);
  });

  it("ignores a late worker that lost its claim", async () => {
    const { id } = await addOrder("late.com");
    const stale = await claimNextOrder(db, options.leaseMs);
    if (!stale) throw new Error("Nothing was claimed.");
    await expireLeases();
    await processNextOrder(db, fakeProviders().providers, options);
    const before = await orderState(id);

    // The first worker wakes up. Give it work, so it tries to write.
    await db.update(mailboxes).set({ status: "PENDING" });
    const { providers } = fakeProviders(() => true);
    const result = await provisionClaimedOrder(db, providers, stale, options);

    expect(result).toEqual({ outcome: "lost", orderId: id });
    const after = await orderState(id);
    expect(after.order).toEqual(before.order);
    expect(after.changes).toEqual(before.changes);
    expect(after.boxes.map((m) => m.error)).toEqual([null, null, null]);
  });

  it("keeps its claim during calls longer than the lease", async () => {
    await addOrder("slow.com", 1);
    const short = { leaseMs: 600, concurrency: 1 };
    const slow = fakeProviders(() => false, 1500);

    const first = processNextOrder(db, slow.providers, short);
    await sleep(1100);
    const second = await processNextOrder(db, slow.providers, short);

    expect(second).toEqual({ outcome: "idle" });
    expect((await first).outcome).toBe("ACTIVE");
    expect(slow.calls).toHaveLength(1);
  });
});
