# Mailbox Order Manager

**Demo video:** [watch (2 min 16 s)](public/iyrix-mailbox-order-manager-full-video.mp4)

An internal tool for ordering pre-warmed Google and Microsoft mailboxes. Next.js, PostgreSQL, Drizzle, Radix Themes and a background worker.

- [Architecture](docs/ARCHITECTURE.md)
- [AI worklog](docs/AI_WORKLOG.md)
- [The brief](docs/TASK.md)

## You need

- Node.js 24 or newer, with npm
- Podman with `podman compose` (see [Using Docker](#using-docker))
- Free ports 3000 and 5433

## Setup

```bash
git clone https://github.com/Hamid6426/iyrix-mailbox-order-manager.git
cd iyrix-mailbox-order-manager
npm ci
cp .env.example .env
```

Open `.env` and fill in two empty values:

| Setting             | Value                                                  |
| ------------------- | ------------------------------------------------------ |
| `POSTGRES_PASSWORD` | Letters and digits, for example `openssl rand -hex 24` |
| `SESSION_SECRET`    | At least 32 characters: `openssl rand -hex 32`         |

## Database, migrations, seed

```bash
npm run docker:db     # starts PostgreSQL on port 5433
npm run db:migrate    # creates the tables
npm run db:seed       # creates the demo users
```

If `db:migrate` cannot connect, the database is still starting. Run it again after a few seconds.

## Start the app and the worker

In two terminals:

```bash
npm run dev       # http://localhost:3000
```

```bash
npm run worker    # provisions waiting orders
```

`npm run worker -- --once` exits when no order is waiting.

`npm run docker:dev:down` stops the database. Data is kept.

## Logins

Demo users, for local use only.

| Role     | Email             | Password       |
| -------- | ----------------- | -------------- |
| Admin    | admin@example.com | admin-demo-123 |
| Customer | alice@example.com | alice-demo-123 |
| Customer | bob@example.com   | bob-demo-123   |

To switch users, press **Sign out** in the sidebar or on the home page.

## Try it

1. Sign in as Alice and create an order with 1 mailbox. It will usually succeed.
2. Create an order with 10 mailboxes. It will usually fail, because each mailbox fails about 20% of the time.
3. Reload to see progress. The pages do not refresh on their own.
4. Sign in as the admin, open **Orders**, open the failed order to read its audit log, and press **Retry**.

## Screens

| Address              | Who      | What                                                  |
| -------------------- | -------- | ----------------------------------------------------- |
| `/`                  | Everyone | Home page with sign in                                |
| `/login`             | Everyone | Sign in                                               |
| `/orders`            | Customer | Own orders                                            |
| `/orders/new`        | Customer | Create an order                                       |
| `/orders/[id]`       | Customer | Mailbox status and audit log                          |
| `/admin`             | Admin    | Order count per status                                |
| `/admin/orders`      | Admin    | All orders, status and provider filters, pages, retry |
| `/admin/orders/[id]` | Admin    | Mailboxes, audit log, retry                           |

## API

| Endpoint                            | What it does                                     |
| ----------------------------------- | ------------------------------------------------ |
| `POST /api/auth/login`              | Sets a session cookie that lasts 8 hours         |
| `POST /api/auth/logout`             | Removes the session cookie                       |
| `GET /api/admin/orders`             | List orders. Query: `status`, `provider`, `page` |
| `GET /api/admin/orders/[id]`        | One order with mailboxes and audit log           |
| `POST /api/admin/orders/[id]/retry` | Move a failed order back to `PENDING`            |

Admin endpoints return 401 without a session and 403 for customers. Errors look like this:

```json
{
  "error": { "code": "VALIDATION_ERROR", "message": "Some fields are invalid." }
}
```

```bash
curl -c cookies.txt http://localhost:3000/api/auth/login \
  -H "content-type: application/json" \
  -d '{"email":"admin@example.com","password":"admin-demo-123"}'
curl -b cookies.txt "http://localhost:3000/api/admin/orders?status=failed"
```

## Tests

The database must be running.

| Command                    | Runs              | Needs the database |
| -------------------------- | ----------------- | ------------------ |
| `npm test`                 | Everything        | Yes                |
| `npm run test:unit`        | Unit tests        | No                 |
| `npm run test:integration` | Integration tests | Yes                |

Integration tests use their own database (`iyrix_dev_test`), created automatically. Development data is not touched.

Other checks: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build`.

## Everything in containers

Instead of `npm run dev` and `npm run worker`:

```bash
npm run docker:dev        # database, app and worker
npm run db:migrate
npm run db:seed
npm run docker:dev:down   # stop; data is kept
```

The first image build takes several minutes. After changing dependencies, run `npm run docker:dev:deps`.

## Using Docker

The npm scripts call `podman compose`. With Docker, run the same commands with `docker compose`:

```bash
docker compose up -d db      # database only
docker compose up -d --build # database, app and worker
docker compose down
```

Docker has not been tested. The project was built with Podman.

## Known limitations

**Orders and worker**

- A large order usually needs several retries: any failed mailbox fails the order.
- A worker that dies at the wrong moment repeats a provider call, so a real provider must accept the same address twice.
- Reloading the page during a request, then typing the order again, can create a second order.
- Orders are created through the web form only. There is no customer API.

**Accounts**

- No way to create users apart from the seed.
- Signing out removes the cookie. A copied session token stays valid until it expires.
- A removed or demoted user keeps access until the session ends (8 hours).
- After 5 failed sign ins an email is blocked for up to 15 minutes. The count is held in memory, and anyone who knows an email can trigger the block.

**Pages**

- No automatic refresh.
- "Not found" and redirects are returned with HTTP status 200, because the page is already streaming.
- A badly encoded address, such as `/api/admin/orders/%E0%A4%A`, returns 500.

**Not finished or not tested**

- The setup is for local use only. There is no production deployment, and the seed refuses to run with `NODE_ENV=production`.
- Tests cover rules, services and the database. Pages and route handlers have no automated tests.
- Drizzle is a release candidate (`1.0.0-rc.6`).
