# Architecture

## Overview

```mermaid
flowchart LR
    Browser --> App["Next.js: pages, actions, API routes"]
    App --> Services
    Worker --> Services
    Services --> Repositories --> DB[(PostgreSQL)]
    Services --> Rules["Rules and schemas"]
    Worker --> Providers["Provider interface"]
    Providers --> Google["Google mock"]
    Providers --> Microsoft["Microsoft mock"]
```

The app and the worker are separate processes. They share the services and talk only through the database.

## Design patterns

### 1. Layered code (service layer and repositories)

- **Where:** `src/app`, `src/services`, `src/repositories`, `src/lib`, `src/schemas`, `src/types`. File names carry the role: `order.service.ts`, `order.repository.ts`, `order.schema.ts`.
- **Why:** pages, API routes, the worker and the tests all call the same services. Services own permissions and transactions. Repositories hold queries only. Services receive the database as an argument, so tests pass a test database.
- **Rejected:** queries inside Server Components and route handlers. Less code at first, but rules get copied and cannot be tested without Next.js.

### 2. State machine

- **Where:** `src/lib/order-status.ts`.
- **Why:** one table lists every allowed move and who may make it. Anything else throws an `INVALID_TRANSITION` error. The test tries all 48 combinations of actor, start and end status. The UI asks the same table whether to show "Retry".
- **Rejected:** `if` checks in each service. A new caller can easily skip one. A database trigger was also left out: it would hold a second copy of the rules.

### 3. Strategy (provider interface and registry)

- **Where:** `src/lib/providers/mailbox.provider.ts`, `google.provider.ts`, `microsoft.provider.ts`, `provider.registry.ts`.
- **Why:** the worker only knows `createMailbox(address)`. A real provider replaces a mock in the registry. Tests pass fake providers that record each call. The two mocks share their delay and failure behaviour in `mock.provider.ts`.
- **Rejected:** a `switch` on the provider name inside the worker. Every new provider would change the worker.

### 4. Queue and worker on PostgreSQL

- **Where:** `src/services/provisioning.service.ts`, `src/repositories/provisioning.repository.ts`, `src/worker/main.ts`.
- **How an order is never processed twice:**

| Safeguard     | What it prevents                                                       |
| ------------- | ---------------------------------------------------------------------- |
| Row lock      | `FOR UPDATE SKIP LOCKED` stops two workers claiming the same order     |
| Lease         | A 30 second claim. If the worker dies, another takes over when it ends |
| Heartbeat     | A slow but healthy worker keeps its claim                              |
| Claim token   | A worker that lost its claim cannot write anything                     |
| DB constraint | An order is `PROVISIONING` exactly when it has a claim token and lease |

- **Limit:** provider calls happen at least once, not exactly once. A worker can die after the provider created a mailbox and before saving it. `createMailbox` must therefore return the same mailbox when repeated.
- **Why:** the orders table already holds the work. No extra service to run, and claiming is transactional with the data.
- **Rejected:** Redis with a job library. It adds a second store, and keeping it in step with the database needs an outbox or similar.

### 5. Idempotency key

- **Where:** unique constraint on `(customer_id, idempotency_key)` in `src/db/schema.ts`, `src/services/order.service.ts`, `src/app/(dash)/orders/new/order-form.tsx`.
- **Why:** the database decides the winner, so parallel requests are safe. A repeat returns the first order. The same key with different details is rejected. The form keeps its key when a request fails, because the order may already exist.
- **Rejected:** looking for an existing order before inserting. Two requests can both find nothing.

### 6. Transactional audit log

- **Where:** `order_events` table. Written by the order, provisioning and admin services.
- **Why:** the status change and its log entry are saved in one transaction, so neither exists without the other.
- **Rejected:** a database trigger. It cannot easily know who acted or why.

### 7. Central error mapping

- **Where:** `src/lib/errors.ts`, `src/lib/http/error-response.ts`.
- **Why:** expected failures are `Error` values with a code and a safe message, made by factory functions and recognised by `isDomainError` and `isErrorCode`. One function maps codes to HTTP statuses, and a missing mapping is a type error. Unexpected errors return a generic 500 and are logged.
- **Rejected:** building responses in each route. Formats drift apart and internal details leak.

### 8. Validation at the boundary

- **Where:** zod schemas in `src/schemas`, parsed inside services. Types derived from them are in `src/types`.
- **Why:** every caller gets the same rules, and the input type comes from the schema.
- **Rejected:** validating only in the form. Anyone can call the server directly. Database checks back up the most important rules.

### 9. Session guard (data access layer)

- **Where:** `src/lib/auth/current-user.ts`, plus role checks inside services.
- **Why:** each page, action and route checks the session before any query. Customer queries are also scoped by customer ID, so another customer's order looks missing.
- **Rejected:** a guard only in the layout. Layouts do not run again on every navigation and do not protect actions.

## Security choices

| Choice           | Where                             | Reason                                          | Rejected                                      |
| ---------------- | --------------------------------- | ----------------------------------------------- | --------------------------------------------- |
| scrypt passwords | `src/lib/auth/password.ts`        | Built into Node                                 | A library with native code                    |
| Signed cookie    | `src/lib/auth/session.ts`         | No session table; `httpOnly`, 8 hours           | Database sessions, which can be revoked       |
| Attempt limiter  | `src/lib/auth/attempt-limiter.ts` | Slows password guessing, safe under parallelism | A database counter, needed for many instances |

## Data model

| Table          | Holds                                              |
| -------------- | -------------------------------------------------- |
| `users`        | Email, password hash, role                         |
| `orders`       | Order, status, idempotency key, claim token, lease |
| `mailboxes`    | One row per mailbox, status, provider ID, error    |
| `order_events` | Audit log: from, to, who, message                  |

An order is `ACTIVE` when every mailbox is. If any fails, the order is `FAILED`. A retry repeats only the failed mailboxes.
