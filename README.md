This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Setup

1. Copy `.env.example` to `.env.local` (development) and `.env` (production). Set `POSTGRES_PASSWORD` and `SESSION_SECRET` in both.
2. Run one of these:

| Command               | What it starts                                 | URL                   |
| --------------------- | ---------------------------------------------- | --------------------- |
| `npm run docker:dev`  | PostgreSQL (port 5433) and the app, hot reload | http://localhost:3000 |
| `npm run docker:prod` | PostgreSQL (not published) and the built app   | http://localhost:3001 |

Stop with `npm run docker:dev:down` or `npm run docker:prod:down`. Data stays in the volumes.

After changing dependencies, run `npm run docker:dev:deps`. Run Drizzle through `npm run db:generate`, `db:migrate` and `db:studio`. They use `.env.local`.

## Database

With the dev database running:

```bash
npm run db:migrate
npm run db:seed
```

Demo logins (local only):

| Role     | Email             | Password       |
| -------- | ----------------- | -------------- |
| Admin    | admin@example.com | admin-demo-123 |
| Customer | alice@example.com | alice-demo-123 |
| Customer | bob@example.com   | bob-demo-123   |

## Login

Sign in at http://localhost:3000/login. The page calls `POST /api/auth/login`, which sets a session cookie that lasts 8 hours.

After 5 failed attempts for an email, sign in is blocked for up to 15 minutes. The count is held in memory, so a restart clears it and it is not shared between app instances. Anyone who knows an email can trigger the block for it.

```bash
curl -i http://localhost:3000/api/auth/login \
  -H "content-type: application/json" \
  -d '{"email":"admin@example.com","password":"admin-demo-123"}'
```

## Customer

Sign in as a customer to open http://localhost:3000/orders: your own orders, a form to create one, and each order's mailboxes and audit log. The pages do not refresh on their own, so reload to see progress. Sending the same form again creates one order, but reloading the page during a request and retyping the order can create a second one.

## Admin

Sign in as the admin to open http://localhost:3000/admin: order counts, a filtered and paginated order list, order detail with mailboxes and audit log, and retry for failed orders.

| Endpoint                            | What it does                                     |
| ----------------------------------- | ------------------------------------------------ |
| `GET /api/admin/orders`             | List orders. Query: `status`, `provider`, `page` |
| `GET /api/admin/orders/[id]`        | One order with mailboxes and audit log           |
| `POST /api/admin/orders/[id]/retry` | Move a failed order back to `PENDING`            |

These need an admin session cookie. Without one they return 401, and 403 for customers.

## Worker

The worker provisions waiting orders. `npm run docker:dev` already starts one. To run it on your machine instead:

```bash
npm run worker            # keeps running
npm run worker -- --once  # exits when no order is waiting
```

Running several workers at once is safe.

- A worker claims an order with `FOR UPDATE SKIP LOCKED`, a claim token and a 30 second lease that it keeps renewing.
- If a worker dies, another takes the order over when the lease runs out. Mailboxes already created are not requested again.
- A worker can die after the provider created a mailbox but before saving it. The call is then repeated, so a real provider must accept the same address twice.
- The mock providers take 2 to 4 seconds per mailbox and fail about 20% of calls. An order is `FAILED` if any mailbox fails, so large orders usually need several retries.

## Tests

| Command                    | Runs              | Needs the dev database |
| -------------------------- | ----------------- | ---------------------- |
| `npm test`                 | Everything        | Yes                    |
| `npm run test:unit`        | Unit tests        | No                     |
| `npm run test:integration` | Integration tests | Yes                    |

Integration tests use their own database (`iyrix_dev_test`), created automatically. Development data is not touched.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
