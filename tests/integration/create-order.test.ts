import { asc, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";

import { mailboxes, orderEvents, orders, users } from "../../src/db/schema";
import {
  ForbiddenError,
  IdempotencyConflictError,
} from "../../src/domain/errors";
import type { CurrentUser } from "../../src/domain/user";
import { createOrder } from "../../src/services/order-service";
import { getTestDbCredentials } from "./test-database";

const pool = new Pool(getTestDbCredentials());
const db = drizzle({ client: pool });

const input = {
  domain: "example.com",
  provider: "google",
  mailboxCount: 3,
  idempotencyKey: "key-1",
};

async function addCustomer(email: string): Promise<CurrentUser> {
  const [user] = await db
    .insert(users)
    .values({ email, passwordHash: "unused", role: "CUSTOMER" })
    .returning({ id: users.id, role: users.role });
  if (!user) throw new Error("User was not created.");
  return user;
}

describe("createOrder", () => {
  let alice: CurrentUser;

  beforeEach(async () => {
    // Only ever runs against the *_test database.
    await db.execute(
      sql`truncate ${orderEvents}, ${mailboxes}, ${orders}, ${users} restart identity`,
    );
    alice = await addCustomer("alice@test.local");
  });

  afterAll(() => pool.end());

  it("saves the order, its mailboxes and the audit entry", async () => {
    const { order, created } = await createOrder(db, alice, input);

    expect(created).toBe(true);
    expect(order).toMatchObject({
      customerId: alice.id,
      domain: "example.com",
      provider: "GOOGLE",
      mailboxCount: 3,
      status: "PENDING",
    });

    const boxes = await db
      .select()
      .from(mailboxes)
      .where(eq(mailboxes.orderId, order.id))
      .orderBy(asc(mailboxes.address));
    expect(boxes.map((m) => [m.address, m.status])).toEqual([
      ["mailbox01@example.com", "PENDING"],
      ["mailbox02@example.com", "PENDING"],
      ["mailbox03@example.com", "PENDING"],
    ]);

    expect(await db.select().from(orderEvents)).toMatchObject([
      {
        orderId: order.id,
        fromStatus: null,
        toStatus: "PENDING",
        actorId: alice.id,
      },
    ]);
  });

  it("returns the first order when the request is sent again", async () => {
    const first = await createOrder(db, alice, input);
    const second = await createOrder(db, alice, input);

    expect(second.created).toBe(false);
    expect(second.order.id).toBe(first.order.id);
    expect(await db.$count(orders)).toBe(1);
    expect(await db.$count(mailboxes)).toBe(3);
    expect(await db.$count(orderEvents)).toBe(1);
  });

  it("creates one order when identical requests arrive together", async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, () => createOrder(db, alice, input)),
    );

    expect(results.filter((r) => r.created)).toHaveLength(1);
    expect(new Set(results.map((r) => r.order.id)).size).toBe(1);
    expect(await db.$count(orders)).toBe(1);
    expect(await db.$count(mailboxes)).toBe(3);
    expect(await db.$count(orderEvents)).toBe(1);
  });

  it("rejects a reused key with different details", async () => {
    await createOrder(db, alice, input);

    await expect(
      createOrder(db, alice, { ...input, mailboxCount: 4 }),
    ).rejects.toThrow(IdempotencyConflictError);
    expect(await db.$count(orders)).toBe(1);
  });

  it("keeps idempotency keys separate for each customer", async () => {
    const bob = await addCustomer("bob@test.local");

    await createOrder(db, alice, input);
    const result = await createOrder(db, bob, input);

    expect(result.created).toBe(true);
    expect(await db.$count(orders)).toBe(2);
  });

  it("saves nothing for invalid input", async () => {
    await expect(
      createOrder(db, alice, { ...input, mailboxCount: 51 }),
    ).rejects.toThrow(ZodError);
    expect(await db.$count(orders)).toBe(0);
  });

  it("does not let an admin create an order", async () => {
    await expect(
      createOrder(db, { ...alice, role: "ADMIN" }, input),
    ).rejects.toThrow(ForbiddenError);
    expect(await db.$count(orders)).toBe(0);
  });

  it("saves nothing when the last step fails", async () => {
    // Block audit log inserts, which happen after the order and mailboxes.
    await db.execute(
      sql`alter table ${orderEvents} add constraint block_inserts check (false)`,
    );
    try {
      await expect(createOrder(db, alice, input)).rejects.toThrow();
    } finally {
      await db.execute(
        sql`alter table ${orderEvents} drop constraint block_inserts`,
      );
    }

    expect(await db.$count(orders)).toBe(0);
    expect(await db.$count(mailboxes)).toBe(0);
  });
});
