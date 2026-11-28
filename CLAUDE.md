@AGENTS.md

# Mailbox Order Manager

Customers order pre-warmed Google or Microsoft mailboxes. A background worker provisions them. Admins watch and retry. The brief is in `docs/TASK.md`.

## Stack

Next.js 16 (App Router, Cache Components), React 19, TypeScript (strict), PostgreSQL 18, Drizzle 1.0 release candidate with `pg`, zod, Vitest, Tailwind 4, Radix Themes, lucide-react, Podman.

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
| `npm run docker:dev:down` | Stop the containers, keep the data                |
| `npm run docker:dev:deps` | Rebuild after changing dependencies in containers |

Before calling a change done: `typecheck`, `lint`, `format:check`, `test`, `build`.

## Layers

```
src/app            pages, route handlers, Server Actions: check session, parse, call a service
src/components     UI shared by admin and dash pages (Radix UI + lucide-react)
src/db             schema, connection, seed, types
src/lib            pure rules, errors, auth, http helpers, mailbox providers
src/repositories   database queries only
src/schemas        zod schemas
src/types          boundary types, derived from the schemas where one exists
src/services       workflows and permission checks, own the transactions
src/worker         the worker process
tests/unit         unit tests mirroring src/
tests/integration  tests against a real database
```

## Rules

- No business logic in route handlers, actions or components.
- Order status changes only through `src/lib/order-status.ts`, and each one writes an `order_events` row in the same transaction.
- Every page, Server Action and route handler checks the session itself, before any query. A layout is not a guard.
- Customer queries are always scoped by the customer ID.
- Expected failures are functional `DomainError` values from `src/lib/errors.ts`. Only `src/lib/http/error-response.ts` turns errors into responses.
- Use `@/*` for `src/*` imports and `#/*` for `tests/*` imports.
- File names are kebab-case with a role suffix: `admin-order.service.ts`, `user.repository.ts`, `login.schema.ts`, `google.provider.ts`.
- No em dashes in code, comments or documents.

## Gotchas

- Read the Next.js docs in `node_modules/next/dist/docs/` before writing Next.js code.
- With Cache Components, `cookies()`, `params`, `searchParams` and queries must be inside `<Suspense>`. `crypto.randomUUID()` during render breaks the build.
- Never call `getDb()` at module level: `next build` runs without database settings.
- There is one `.env` file and one `docker-compose.yml`, for local use only.
- Tailwind runs through the Turbopack loader in `next.config.ts`. There is no PostCSS config.
- Do not commit `.env`.
