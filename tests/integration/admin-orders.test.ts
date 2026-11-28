import { asc, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { mailboxes, orderEvents, orders, users } from "@/db/schema";
import type { OrderStatus } from "@/lib/order-status";
import type { CurrentUser, UserRole } from "@/lib/user";
import { orderListQuerySchema } from "@/schemas/admin-orders.schema";
import type { Provider } from "@/schemas/order.schema";
import {
  getOrderDetail,
  getOrderStatusCounts,
  listOrders,
  retryOrder,
} from "@/services/admin-order.service";
import { getTestDbCredentials } from "#/integration/test-database";

const pool = new Pool(getTestDbCredentials());
const db = drizzle({ client: pool });

const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

async function addUser(email: string, role: UserRole): Promise<CurrentUser> {
  const [user] = await db
    .insert(users)
    .values({ email, passwordHash: "unused", role })
    .returning({ id: users.id, role: users.role });
  if (!user) throw new Error("User was not created.");
  return user;
}

describe("admin orders", () => {
  let admin: CurrentUser;
  let customer: CurrentUser;
  let sequence: number;

  /** Each order is one minute newer than the one added before it. */
  async function addOrder(
    status: OrderStatus = "PENDING",
    provider: Provider = "GOOGLE",
  ) {
    sequence += 1;
    const claimed = status === "PROVISIONING";
    const [order] = await db
      .insert(orders)
      .values({
        customerId: customer.id,
        domain: `domain${sequence}.com`,
        provider,
        mailboxCount: 3,
        status,
        idempotencyKey: `key-${sequence}`,
        claimToken: claimed ? UNKNOWN_ID : null,
        leaseExpiresAt: claimed ? new Date() : null,
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, sequence)),
      })
      .returning();
    if (!order) throw new Error("Order was not created.");
    return order;
  }

  /** A FAILED order with one mailbox that worked and two that did not. */
  async function addFailedOrder() {
    const order = await addOrder("FAILED");
    // Inserted out of order to check how the detail sorts them.
    await db.insert(mailboxes).values([
      {
        orderId: order.id,
        address: "mailbox03@example.com",
        status: "FAILED",
        error: "Quota exceeded.",
      },
      {
        orderId: order.id,
        address: "mailbox01@example.com",
        status: "ACTIVE",
        externalId: "external-1",
      },
      {
        orderId: order.id,
        address: "mailbox02@example.com",
        status: "FAILED",
        externalId: "external-2",
        error: "Timed out.",
      },
    ]);
    return order;
  }

  function mailboxRows(orderId: string) {
    return db
      .select()
      .from(mailboxes)
      .where(eq(mailboxes.orderId, orderId))
      .orderBy(asc(mailboxes.address));
  }

  function list(params: Record<string, string> = {}) {
    return listOrders(db, admin, orderListQuerySchema.parse(params));
  }

  beforeEach(async () => {
    // Only ever runs against the *_test database.
    await db.execute(
      sql`truncate ${orderEvents}, ${mailboxes}, ${orders}, ${users} restart identity`,
    );
    sequence = 0;
    admin = await addUser("admin@test.local", "ADMIN");
    customer = await addUser("customer@test.local", "CUSTOMER");
  });

  afterAll(() => pool.end());

  describe("listOrders", () => {
    it("returns an empty first page when there are no orders", async () => {
      expect(await list()).toEqual({
        orders: [],
        page: 1,
        pageSize: 10,
        total: 0,
        pageCount: 1,
      });
    });

    it("returns each order with the customer's email", async () => {
      const order = await addOrder();

      expect((await list()).orders).toEqual([
        {
          id: order.id,
          customerEmail: "customer@test.local",
          domain: "domain1.com",
          provider: "GOOGLE",
          mailboxCount: 3,
          status: "PENDING",
          createdAt: order.createdAt,
          updatedAt: order.updatedAt,
        },
      ]);
    });

    it("filters by status, provider and both", async () => {
      const a = await addOrder("PENDING", "GOOGLE");
      const b = await addOrder("FAILED", "GOOGLE");
      const c = await addOrder("FAILED", "MICROSOFT");

      const ids = async (params: Record<string, string>) => {
        const result = await list(params);
        expect(result.total).toBe(result.orders.length);
        return result.orders.map((o) => o.id);
      };

      expect(await ids({})).toEqual([c.id, b.id, a.id]);
      expect(await ids({ status: "FAILED" })).toEqual([c.id, b.id]);
      expect(await ids({ provider: "google" })).toEqual([b.id, a.id]);
      expect(await ids({ status: "FAILED", provider: "GOOGLE" })).toEqual([
        b.id,
      ]);
      expect(await ids({ status: "ACTIVE" })).toEqual([]);
    });

    it("splits the matching orders into pages, newest first", async () => {
      const added: string[] = [];
      for (let i = 0; i < 12; i += 1) {
        added.push((await addOrder("FAILED")).id);
      }
      await addOrder("PENDING");
      const newestFirst = added.toReversed();

      const first = await list({ status: "FAILED" });
      const second = await list({ status: "FAILED", page: "2" });
      const beyond = await list({ status: "FAILED", page: "3" });

      expect(first).toMatchObject({ page: 1, total: 12, pageCount: 2 });
      expect(first.orders.map((o) => o.id)).toEqual(newestFirst.slice(0, 10));
      expect(second).toMatchObject({ page: 2, total: 12, pageCount: 2 });
      expect(second.orders.map((o) => o.id)).toEqual(newestFirst.slice(10));
      expect(beyond).toMatchObject({ orders: [], total: 12, pageCount: 2 });
    });
  });

  describe("getOrderStatusCounts", () => {
    it("reports zero for every status without orders", async () => {
      expect(await getOrderStatusCounts(db, admin)).toEqual({
        PENDING: 0,
        PROVISIONING: 0,
        ACTIVE: 0,
        FAILED: 0,
      });
    });

    it("counts the orders in each status", async () => {
      await addOrder("PENDING");
      await addOrder("PROVISIONING");
      await addOrder("FAILED");
      await addOrder("FAILED");

      expect(await getOrderStatusCounts(db, admin)).toEqual({
        PENDING: 1,
        PROVISIONING: 1,
        ACTIVE: 0,
        FAILED: 2,
      });
    });
  });

  describe("getOrderDetail", () => {
    it("returns the order, its mailboxes and the audit log", async () => {
      const order = await addFailedOrder();
      await db.insert(orderEvents).values([
        {
          orderId: order.id,
          fromStatus: null,
          toStatus: "PENDING",
          actorId: customer.id,
          message: "Order created.",
        },
        {
          orderId: order.id,
          fromStatus: "PROVISIONING",
          toStatus: "FAILED",
          actorId: null,
          message: null,
        },
      ]);
      const other = await addFailedOrder();

      const detail = await getOrderDetail(db, admin, order.id);

      expect(detail).toMatchObject({
        id: order.id,
        customerEmail: "customer@test.local",
        status: "FAILED",
      });
      const boxes = detail.mailboxes.map((m) => [m.address, m.status, m.error]);
      expect(boxes).toEqual([
        ["mailbox01@example.com", "ACTIVE", null],
        ["mailbox02@example.com", "FAILED", "Timed out."],
        ["mailbox03@example.com", "FAILED", "Quota exceeded."],
      ]);
      expect(detail.events).toMatchObject([
        {
          fromStatus: null,
          toStatus: "PENDING",
          actorEmail: "customer@test.local",
          message: "Order created.",
        },
        {
          fromStatus: "PROVISIONING",
          toStatus: "FAILED",
          actorEmail: null,
          message: null,
        },
      ]);
      expect((await getOrderDetail(db, admin, other.id)).events).toEqual([]);
    });

    it.each([UNKNOWN_ID, "not-a-uuid"])(
      "does not find the order %s",
      async (id) => {
        await addOrder();

        await expect(getOrderDetail(db, admin, id)).rejects.toMatchObject({
          code: "NOT_FOUND",
        });
      },
    );
  });

  describe("retryOrder", () => {
    it("queues the order again and records who did it", async () => {
      const order = await addFailedOrder();

      await retryOrder(db, admin, order.id);

      const detail = await getOrderDetail(db, admin, order.id);
      expect(detail.status).toBe("PENDING");
      expect(detail.events).toMatchObject([
        {
          fromStatus: "FAILED",
          toStatus: "PENDING",
          actorEmail: "admin@test.local",
          message: "Retried by admin.",
        },
      ]);
      expect(await mailboxRows(order.id)).toMatchObject([
        { status: "ACTIVE", externalId: "external-1", error: null },
        { status: "PENDING", externalId: "external-2", error: null },
        { status: "PENDING", externalId: null, error: null },
      ]);
      expect(await db.select().from(orders)).toMatchObject([
        { claimToken: null, leaseExpiresAt: null },
      ]);
    });

    it("leaves other failed orders alone", async () => {
      const order = await addFailedOrder();
      const other = await addFailedOrder();
      const before = await mailboxRows(other.id);

      await retryOrder(db, admin, order.id);

      expect((await getOrderDetail(db, admin, other.id)).status).toBe("FAILED");
      expect(await mailboxRows(other.id)).toEqual(before);
    });

    it.each(["PENDING", "PROVISIONING", "ACTIVE"] as const)(
      "rejects a %s order and writes nothing",
      async (status) => {
        const order = await addOrder(status);
        await db.insert(mailboxes).values({
          orderId: order.id,
          address: "mailbox01@example.com",
          status: "FAILED",
          error: "Timed out.",
        });
        const before = await mailboxRows(order.id);

        await expect(retryOrder(db, admin, order.id)).rejects.toMatchObject({
          code: "INVALID_TRANSITION",
          from: status,
          to: "PENDING",
          actor: "ADMIN",
        });

        expect(await db.select().from(orders)).toEqual([order]);
        expect(await mailboxRows(order.id)).toEqual(before);
        expect(await db.$count(orderEvents)).toBe(0);
      },
    );

    it.each([UNKNOWN_ID, "not-a-uuid"])(
      "does not find the order %s",
      async (id) => {
        await addFailedOrder();

        await expect(retryOrder(db, admin, id)).rejects.toMatchObject({
          code: "NOT_FOUND",
        });
        expect(await db.$count(orderEvents)).toBe(0);
      },
    );

    it("succeeds once when parallel retries arrive", async () => {
      const order = await addFailedOrder();

      const results = await Promise.allSettled(
        Array.from({ length: 10 }, () => retryOrder(db, admin, order.id)),
      );

      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      const reasons = results.flatMap((r) =>
        r.status === "rejected" ? [r.reason as unknown] : [],
      );
      expect(reasons).toHaveLength(9);
      for (const reason of reasons) {
        expect(reason).toMatchObject({ code: "INVALID_TRANSITION" });
      }
      expect(await db.$count(orderEvents)).toBe(1);
    });

    it("changes nothing when the audit insert fails", async () => {
      const order = await addFailedOrder();
      const before = await mailboxRows(order.id);
      // Block audit log inserts, which happen after the order and mailboxes.
      await db.execute(
        sql`alter table ${orderEvents} add constraint block_inserts check (false)`,
      );
      try {
        await expect(retryOrder(db, admin, order.id)).rejects.toThrow();
      } finally {
        await db.execute(
          sql`alter table ${orderEvents} drop constraint block_inserts`,
        );
      }

      expect(await db.select().from(orders)).toEqual([order]);
      expect(await mailboxRows(order.id)).toEqual(before);
      expect(await db.$count(orderEvents)).toBe(0);
    });
  });

  it("does not let a customer read or retry orders", async () => {
    const order = await addFailedOrder();
    const query = orderListQuerySchema.parse({});

    await expect(listOrders(db, customer, query)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(getOrderStatusCounts(db, customer)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(getOrderDetail(db, customer, order.id)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(retryOrder(db, customer, order.id)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(await db.select().from(orders)).toEqual([order]);
    expect(await db.$count(orderEvents)).toBe(0);
  });
});
