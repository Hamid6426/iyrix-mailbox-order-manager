# Full Stack Engineer Test Task: Mailbox Order Manager (Next.js + PostgreSQL, built with Claude Code)

We want to see how you work with an AI coding agent: how you plan, steer and review, how fast you move, and which design patterns you choose.

| Item  | Value                                              |
| ----- | -------------------------------------------------- |
| Stack | Next.js (App Router, TypeScript) + PostgreSQL      |
| Tool  | Claude Code CLI                                    |
| Time  | 3 to 4 hours of working with Claude Code, hard cap |

## Rules

- Claude Code is your only AI coding tool.
- The work must be your own.
- You must be able to explain every part in a follow-up call.

## What to build

A small internal tool for a company that sells pre-warmed Google and Microsoft mailboxes.

### Users and orders

- Login with seeded users and two roles:
  - `customer`: sees own orders
  - `admin`: sees all
- A customer creates an order: domain, provider (`google` or `microsoft`), mailbox count (1 to 50).
- Order creation is idempotent (sending it twice does not create two orders).

### Status flow

```mermaid
stateDiagram-v2
    PENDING --> PROVISIONING
    PROVISIONING --> ACTIVE
    PROVISIONING --> FAILED
    FAILED --> PENDING: admin retry
```

- Invalid transitions are rejected.
- Every transition is saved to an audit log.

### Worker

- A background worker provisions mailboxes through a provider abstraction (one shared interface for providers).
- Google and Microsoft are mocked: a few seconds per call, about 20% random failure.
- Running the worker twice must never process the same order twice.

### Screens

| Role     | Screens                                                                     |
| -------- | --------------------------------------------------------------------------- |
| Customer | Order list, create form, order detail with per-mailbox status and audit log |
| Admin    | List with status and provider filters, pagination and a retry button        |

### Errors

- Input validation (for example `zod`).
- Consistent error responses.

## Technical rules

- Strict TypeScript.
- PostgreSQL with Prisma or Drizzle.
- Migrations and seed data.
- `docker-compose.yml` for Postgres.
- `.env.example`.
- Layered code: no business logic in route handlers or components.
- Unit tests for the state machine.
- One integration test for order creation.

## Documents

| File                    | Contents                                                                                                                                                                                |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/ARCHITECTURE.md`  | Each design pattern you used (for example Strategy, state machine, repository or service layer, queue and worker): name, where it lives, why you chose it, one alternative you rejected |
| `CLAUDE.md` (repo root) | Claude Code evidence                                                                                                                                                                    |
| `docs/AI_WORKLOG.md`    | Claude Code evidence: your planning approach, 3 to 5 key prompts, at least 2 times Claude Code was wrong and how you fixed it, what you changed by hand, time per phase with a total    |

## What to submit

- GitHub repo shared with us.
- Small, meaningful commits (no single giant commit).
- A README that runs on a clean clone in under 10 minutes, covering:
  - setup, migrations, seed
  - how to start the app and worker
  - admin and customer logins
  - how to run tests
  - known limitations
- A 2 to 3 minute demo video linked at the top of the README, showing:
  - customer creates an order
  - one success and one failure
  - admin sees the audit log and retries
  - tests run

## If you reach 4 hours

Stop and list what is unfinished. Priority order:

1. Order creation and state machine
2. Provider abstraction and worker
3. Admin list with retry and audit log
4. Customer views
5. Tests

## How we review

| Area                                                            | Weight |
| --------------------------------------------------------------- | ------ |
| Approach with Claude Code (planning, steering, critical review) | 25%    |
| Design patterns and architecture                                | 20%    |
| Correctness and robustness (idempotency, safe worker)           | 20%    |
| Code quality and tests                                          | 15%    |
| Time management against scope delivered                         | 10%    |

## Red flags

- One giant commit
- Business logic in route handlers
- No sign the AI output was reviewed
- A README that fails on a clean machine
