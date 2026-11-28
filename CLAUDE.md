@AGENTS.md

# Mailbox Order Manager

Customers order pre-warmed Google or Microsoft mailboxes. A background worker provisions them. Admins watch and retry. The brief is in `docs/TASK.md`.

## Stack

Next.js 16 (App Router, Cache Components), React 19, TypeScript (strict), PostgreSQL 18, Drizzle 1.0 release candidate with `pg`, zod, Vitest, Tailwind 4, Podman.

## Commands

| Command                   | What it does                                      |
| ------------------------- | ------------------------------------------------- |
| `npm run docker:db`       | Start only the development database               |
| `npm run dev`             | Start the app                                     |
| `npm run worker`          | Start a worker (`-- --once` stops when idle)      |
| `npm run db:generate`     | Create a migration after changing the schema      |
| `npm run db:migrate`      | Apply migrations                                  |
| `npm run db:seed`         | Create the demo users                             |
| `npm test`                | All tests (needs the database)                    |
| `npm run test:unit`       | Unit tests only                                   |
| `npm run typecheck`       | Generate route types and type check               |
| `npm run lint`            | ESLint                                            |
| `npm run format`          | Prettier                                          |
| `npm run docker:dev`      | Database, app and worker in containers            |
| `npm run docker:dev:deps` | Rebuild after changing dependencies in containers |

Before calling a change done: `typecheck`, `lint`, `format:check`, `test`, `build`.

## Layers

```
src/app          pages, route handlers, Server Actions: check session, parse, call a service
src/services     workflows and permission checks, own the transactions
src/db           schema, repositories (queries only)
src/domain       pure rules and types, no database or Next.js imports
src/providers    mailbox provider interface and mocks
src/worker       the worker process
src/auth         passwords, session token, session guards, attempt limiter
src/http         error to HTTP response
src/components   UI shared by admin and customer pages
tests/integration  tests against a real database
```

## Rules

- No business logic in route handlers, actions or components.
- Order status changes only through `src/domain/order-status.ts`, and each one writes an `order_events` row in the same transaction.
- Every page, Server Action and route handler checks the session itself, before any query. A layout is not a guard.
- Customer queries are always scoped by the customer ID.
- Expected failures are `DomainError` subclasses. Only `src/http/error-response.ts` turns errors into responses.
- Code under `src/services`, `src/db` and `src/worker` uses relative imports (the worker and seed run through `tsx`). Code under `src/app` uses `@/`.
- No em dashes in code, comments or documents.

## Gotchas

- Read the Next.js docs in `node_modules/next/dist/docs/` before writing Next.js code.
- With Cache Components, `cookies()`, `params`, `searchParams` and queries must be inside `<Suspense>`. `crypto.randomUUID()` during render breaks the build.
- Never call `getDb()` at module level: `next build` runs without database settings.
- `drizzle-kit` loads `.env` (production) by itself. Run it only through the `db:*` scripts.
- `podman-compose` ignores `name:` in override files, so the scripts pass `-p`.
- Tailwind runs through the Turbopack loader in `next.config.ts`. There is no PostCSS config.
- Do not commit `.env` or `.env.local`.
