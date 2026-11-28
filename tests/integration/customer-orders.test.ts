import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { mailboxes, orderEvents, orders, users } from "../../src/db/schema";
import { customerOrderListQuerySchema } from "../../src/domain/customer-orders";
import { ForbiddenError, NotFoundError } from "../../src/domain/errors";
import type { CurrentUser, UserRole } from "../../src/domain/user";
import {
  getCustomerOrder,
  listCustomerOrders,
} from "../../src/services/customer-order-service";
import { getTestDbCredentials } from "./test-database";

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

describe("customer orders", () => {
  let admin: CurrentUser;
  let customer: CurrentUser;
  let stranger: CurrentUser;
  let sequence: number;

  /** Each order is one minute newer than the one added before it. */
  async function addOrder(owner: CurrentUser = customer) {
    sequence += 1;
    const [order] = await db
      .insert(orders)
      .values({
        customerId: owner.id,
        domain: `domain${sequence}.com`,
        provider: "GOOGLE",
        mailboxCount: 2,
        status: "FAILED",
        idempotencyKey: `key-${sequence}`,
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, sequence)),
      })
      .returning();
    if (!order) throw new Error("Order was not created.");
    return order;
  }

  /** An order with two mailboxes and one audit log entry per kind of actor. */
  async function addOrderWithHistory(owner: CurrentUser = customer) {
    const order = await addOrder(owner);
    // Inserted out of order to check how the detail sorts them.
    await db.insert(mailboxes).values([
      {
        orderId: order.id,
        address: "mailbox02@example.com",
        status: "FAILED",
        externalId: "external-2",
        error: "Timed out.",
      },
      {
        orderId: order.id,
        address: "mailbox01@example.com",
        status: "ACTIVE",
        externalId: "external-1",
      },
    ]);
    await db.insert(orderEvents).values([
      {
        orderId: order.id,
        fromStatus: null,
        toStatus: "PENDING",
        actorId: owner.id,
        message: "Order created.",
      },
      {
        orderId: order.id,
        fromStatus: "PROVISIONING",
        toStatus: "FAILED",
        actorId: null,
        message: null,
      },
      {
        orderId: order.id,
        fromStatus: "FAILED",
        toStatus: "PENDING",
        actorId: admin.id,
        message: "Retried by admin.",
      },
    ]);
    return order;
  }

  function list(user: CurrentUser, params: Record<string, string> = {}) {
    return listCustomerOrders(
      db,
      user,
      customerOrderListQuerySchema.parse(params),
    );
  }

  beforeEach(async () => {
    // Only ever runs against the *_test database.
    await db.execute(
      sql`truncate ${orderEvents}, ${mailboxes}, ${orders}, ${users} restart identity`,
    );
    sequence = 0;
    admin = await addUser("admin@test.local", "ADMIN");
    customer = await addUser("customer@test.local", "CUSTOMER");
    stranger = await addUser("stranger@test.local", "CUSTOMER");
  });

  afterAll(() => pool.end());

  describe("listCustomerOrders", () => {
    it("returns an empty first page when the customer has no orders", async () => {
      await addOrder(stranger);

      expect(await list(customer)).toEqual({
        orders: [],
        page: 1,
        pageSize: 10,
        total: 0,
        pageCount: 1,
      });
    });

    it("returns only the customer's own orders", async () => {
      const own = await addOrder(customer);
      const other = await addOrder(stranger);

      expect(await list(customer)).toMatchObject({ total: 1, pageCount: 1 });
      expect((await list(customer)).orders).toEqual([
        {
          id: own.id,
          domain: "domain1.com",
          provider: "GOOGLE",
          mailboxCount: 2,
          status: "FAILED",
          createdAt: own.createdAt,
          updatedAt: own.updatedAt,
        },
      ]);
      expect((await list(stranger)).orders.map((o) => o.id)).toEqual([
        other.id,
      ]);
    });

    it("splits the customer's orders into pages, newest first", async () => {
      const added: string[] = [];
      for (let i = 0; i < 12; i += 1) {
        added.push((await addOrder(customer)).id);
        await addOrder(stranger);
      }
      const newestFirst = added.toReversed();

      const first = await list(customer);
      const second = await list(customer, { page: "2" });
      const beyond = await list(customer, { page: "3" });

      expect(first).toMatchObject({ page: 1, total: 12, pageCount: 2 });
      expect(first.orders.map((o) => o.id)).toEqual(newestFirst.slice(0, 10));
      expect(second).toMatchObject({ page: 2, total: 12, pageCount: 2 });
      expect(second.orders.map((o) => o.id)).toEqual(newestFirst.slice(10));
      expect(beyond).toMatchObject({ orders: [], total: 12, pageCount: 2 });
    });
  });

  describe("getCustomerOrder", () => {
    it("returns the order, its mailboxes and the audit log", async () => {
      const order = await addOrderWithHistory();
      await addOrderWithHistory(customer);

      const detail = await getCustomerOrder(db, customer, order.id);

      expect(detail).toMatchObject({
        id: order.id,
        domain: "domain1.com",
        status: "FAILED",
      });
      const boxes = detail.mailboxes.map((m) => [m.address, m.status, m.error]);
      expect(boxes).toEqual([
        ["mailbox01@example.com", "ACTIVE", null],
        ["mailbox02@example.com", "FAILED", "Timed out."],
      ]);
      expect(detail.events).toMatchObject([
        {
          fromStatus: null,
          toStatus: "PENDING",
          actor: "CUSTOMER",
          message: "Order created.",
        },
        {
          fromStatus: "PROVISIONING",
          toStatus: "FAILED",
          actor: "WORKER",
          message: null,
        },
        {
          fromStatus: "FAILED",
          toStatus: "PENDING",
          actor: "ADMIN",
          message: "Retried by admin.",
        },
      ]);
    });

    it("returns empty lists for an order without mailboxes or events", async () => {
      const order = await addOrder();
      await addOrderWithHistory();

      expect(await getCustomerOrder(db, customer, order.id)).toMatchObject({
        mailboxes: [],
        events: [],
      });
    });

    it("does not find another customer's order", async () => {
      const order = await addOrderWithHistory(stranger);

      await expect(getCustomerOrder(db, customer, order.id)).rejects.toThrow(
        new NotFoundError("Order not found."),
      );
      await expect(
        getCustomerOrder(db, customer, order.id),
      ).rejects.toBeInstanceOf(NotFoundError);
    });

    it.each([UNKNOWN_ID, "not-a-uuid"])(
      "does not find the order %s",
      async (id) => {
        await addOrder();

        await expect(getCustomerOrder(db, customer, id)).rejects.toThrow(
          new NotFoundError("Order not found."),
        );
        await expect(getCustomerOrder(db, customer, id)).rejects.toBeInstanceOf(
          NotFoundError,
        );
      },
    );
  });

  it("returns no user's email address", async () => {
    const order = await addOrderWithHistory();

    const results = [
      await list(customer),
      await getCustomerOrder(db, customer, order.id),
    ];

    expect(JSON.stringify(results)).not.toContain("@test.local");
  });

  it("does not let an admin use the customer reads", async () => {
    const order = await addOrderWithHistory();

    await expect(list(admin)).rejects.toThrow(ForbiddenError);
    await expect(getCustomerOrder(db, admin, order.id)).rejects.toThrow(
      ForbiddenError,
    );
  });
});
