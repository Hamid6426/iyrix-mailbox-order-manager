import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  index,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

import { PROVIDERS } from "../domain/order";
import { ORDER_STATUSES } from "../domain/order-status";
import { USER_ROLES } from "../domain/user";

export const userRole = pgEnum("user_role", USER_ROLES);
export const provider = pgEnum("provider", PROVIDERS);
export const orderStatus = pgEnum("order_status", ORDER_STATUSES);
export const mailboxStatus = pgEnum("mailbox_status", [
  "PENDING",
  "ACTIVE",
  "FAILED",
]);

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    role: userRole("role").notNull(),
    createdAt: createdAt(),
  },
  (t) => [check("users_email_lowercase", sql`${t.email} = lower(${t.email})`)],
);

/** Also the worker queue: workers claim PENDING rows. */
export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => users.id),
    domain: text("domain").notNull(),
    provider: provider("provider").notNull(),
    mailboxCount: smallint("mailbox_count").notNull(),
    status: orderStatus("status").notNull().default("PENDING"),
    idempotencyKey: text("idempotency_key").notNull(),
    /** Set while a worker holds the order. Null otherwise. */
    claimToken: uuid("claim_token"),
    /** An expired lease means the worker died. */
    leaseExpiresAt: timestamp("lease_expires_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("orders_customer_idempotency_key_unique").on(
      t.customerId,
      t.idempotencyKey,
    ),
    check(
      "orders_mailbox_count_range",
      sql`${t.mailboxCount} between 1 and 50`,
    ),
    check("orders_domain_lowercase", sql`${t.domain} = lower(${t.domain})`),
    check(
      "orders_idempotency_key_length",
      sql`char_length(${t.idempotencyKey}) between 1 and 255`,
    ),
    check(
      "orders_claim_matches_status",
      sql`(${t.status} = 'PROVISIONING') = (${t.claimToken} is not null) and (${t.claimToken} is null) = (${t.leaseExpiresAt} is null)`,
    ),
    index("orders_customer_created_idx").on(t.customerId, t.createdAt),
    index("orders_created_idx").on(t.createdAt),
    index("orders_status_created_idx").on(t.status, t.createdAt),
    index("orders_provider_created_idx").on(t.provider, t.createdAt),
    index("orders_status_provider_created_idx").on(
      t.status,
      t.provider,
      t.createdAt,
    ),
  ],
);

export const mailboxes = pgTable(
  "mailboxes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id),
    address: text("address").notNull(),
    status: mailboxStatus("status").notNull().default("PENDING"),
    /** ID returned by the provider. */
    externalId: text("external_id"),
    error: text("error"),
    updatedAt: updatedAt(),
  },
  (t) => [unique("mailboxes_order_address_unique").on(t.orderId, t.address)],
);

/** Audit log. Rows are only inserted. */
export const orderEvents = pgTable(
  "order_events",
  {
    id: bigint("id", { mode: "number" })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id),
    /** Null for the creation event. */
    fromStatus: orderStatus("from_status"),
    toStatus: orderStatus("to_status").notNull(),
    /** Null means the worker made the change. */
    actorId: uuid("actor_id").references(() => users.id),
    message: text("message"),
    createdAt: createdAt(),
  },
  (t) => [index("order_events_order_idx").on(t.orderId, t.id)],
);
