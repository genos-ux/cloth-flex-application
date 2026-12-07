# Cloth Flex API

A REST API for a clothing e-commerce store. It covers authentication, product
and category management, carts, orders, inventory, customers, and Paystack
payments, with Swagger docs generated from the route files.

The API is built with **Bun + Express 5 + TypeScript**, uses **Drizzle ORM**
against **PostgreSQL (Neon)**, stores product images on **Cloudinary**, and is
ready to deploy to **Render**.

See [FEATURES.md](./FEATURES.md) for a full feature guide with every endpoint,
business rule, and example request/response.

## Tech stack

| Area | Technology |
| --- | --- |
| Runtime | Bun |
| Framework | Express 5 |
| Language | TypeScript (strict) |
| Database | PostgreSQL (Neon) |
| ORM / migrations | Drizzle ORM + drizzle-kit |
| Validation | Zod |
| Auth | JWT stored in an httpOnly cookie |
| File uploads | Multer (memory) + Cloudinary |
| Payments | Paystack |
| Docs | Swagger UI (`swagger-jsdoc`) |

## Features at a glance

- Email/password registration and login, JWT cookie sessions, admin and customer roles
- Product CRUD with pagination, search, and category/size/gender filters
- Product image uploads to Cloudinary (up to 5 images per request)
- Category CRUD with visibility and product counts
- Per-user cart with stock checks
- Guest or authenticated order creation with automatic stock deduction
- Inventory dashboard with stock stats and product-level status
- Customer analytics (orders, spend, last order, active/inactive)
- Paystack payment initialization, verification, and signed webhooks
- Auto-generated Swagger documentation
- Health check endpoint
- Render deployment blueprint and Dockerfile

## Project structure

```
.
├── src/
│   ├── server.ts                 # Express app entry point
│   ├── config/
│   │   ├── db.ts                 # Drizzle + pg pool
│   │   ├── cloudinary.ts
│   │   └── swagger.ts
│   ├── db/
│   │   ├── schema.ts             # Drizzle schema
│   │   └── seed.ts               # SKU backfill script
│   ├── middleware/
│   │   ├── auth.middleware.ts    # ensureAuthenticated / isAdmin
│   │   ├── errorHandler.ts
│   │   └── upload_image.middleware.ts
│   ├── modules/
│   │   ├── auth/
│   │   ├── products/
│   │   ├── category/
│   │   ├── carts/
│   │   ├── orders/
│   │   ├── inventory/
│   │   ├── customers/
│   │   ├── payment/
│   │   └── index.route.ts
│   ├── script/admin.ts           # Create an admin user
│   └── utils/                    # Response helpers, exceptions, status codes
├── drizzle/                      # SQL migrations and snapshots
├── .env.example
├── Dockerfile
├── render.yaml
└── package.json
```

## Getting started

### 1. Prerequisites

- [Bun](https://bun.sh) 1.x
- A PostgreSQL database (Neon recommended)
- Optional: Cloudinary account and Paystack account

### 2. Install dependencies

```bash
bun install
```

### 3. Configure environment variables

```bash
cp .env.example .env
```

Fill in the values. See the [environment variables](#environment-variables)
table below.

### 4. Set up the database

Run the migrations:

```bash
bun run db:migrate
```

For local schema experimentation you can use `bun run db:push` instead. Never
use `db:push` against a production database that already has data.

Optionally backfill product SKUs and create an admin user:

```bash
bun run db:seed
bun run admin:create
```

### 5. Run the server

```bash
bun run dev     # nodemon, restarts on file changes
# or
bun run start   # plain run
```

- API: `http://localhost:4000/api`
- Health check: `http://localhost:4000/api/health`
- Swagger UI: `http://localhost:4000/api-docs`

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `NODE_ENV` | No | `development` or `production`. Enables secure cookies in production. |
| `PORT` | No | Server port. Defaults to `4000`; Render sets it automatically. |
| `BASE_URL` | Yes | Public URL of the API, used by Swagger. |
| `FRONTEND_URL` | No | Allowed frontend origin(s), comma separated. Empty allows any origin. |
| `DATABASE_URL` | Yes | Neon PostgreSQL connection string (use the pooled URL). |
| `JWT_SECRET` | Yes | Long random string used to sign login tokens. |
| `ADMIN_NAME` | No | Name used by `admin:create`. |
| `ADMIN_EMAIL` | No | Email used by `admin:create`. |
| `ADMIN_PASSWORD` | Yes in production | Password used by `admin:create`. |
| `CLOUDINARY_CLOUD_NAME` | Yes for uploads | Cloudinary cloud name. |
| `CLOUDINARY_API_KEY` | Yes for uploads | Cloudinary API key. |
| `CLOUDINARY_API_SECRET` | Yes for uploads | Cloudinary API secret. |
| `PAYSTACK_SECRET_KEY` | Yes for payments | Paystack secret key. |

> `.env` is git-ignored. Only `.env.example` is committed.

## NPM / Bun scripts

| Command | Description |
| --- | --- |
| `bun run dev` | Start in watch mode with nodemon |
| `bun run start` | Start the API |
| `bun run typecheck` | Type-check with `tsc --noEmit` |
| `bun run db:generate` | Generate a new migration from `schema.ts` |
| `bun run db:migrate` | Apply pending migrations |
| `bun run db:push` | Push the schema directly (development only) |
| `bun run db:studio` | Open Drizzle Studio |
| `bun run db:seed` | Backfill missing product SKUs |
| `bun run admin:create` | Create an admin user from env vars |
| `bun run health:check` | Ping `/api/health` and exit non-zero on failure |
| `bun run build` | Type-check (the project runs TypeScript directly with Bun) |

## API documentation

Swagger UI is served at `/api-docs`. The JSON spec is built from the
`@swagger` comments in `src/modules/**/*.route.ts`, so keep those annotations
up to date when you change a route.

Authentication uses an **httpOnly cookie** named `access_token`. Log in first
(through the browser or with a cookie jar), then send the cookie with each
protected request.

## Deployment on Render + Neon

### 1. Create the Neon database

1. Create a project and database on [Neon](https://neon.tech).
2. Copy the **pooled** connection string (it contains `-pooler` in the host).
3. Keep `?sslmode=require` in the URL.

### 2. Push the repository to GitHub

Render deploys from a connected Git repository. Make sure `render.yaml`,
`Dockerfile`, and `drizzle/` are committed.

### 3. Create the Render service

The included `render.yaml` defines a Docker web service named `cloth-flex-api`.

- **Blueprint (recommended):** In Render, choose **New → Blueprint**, connect
  the repo, and apply. Render creates the service from `render.yaml`.
- **Manual:** Create a **Web Service**, choose **Docker** as the runtime, and
  use the repository `Dockerfile`.

### 4. Set environment variables

In the Render dashboard, set:

```
NODE_ENV=production
DATABASE_URL=<neon pooled connection string>
JWT_SECRET=<long random string>
BASE_URL=https://<your-service>.onrender.com
FRONTEND_URL=https://<your-frontend-domain>
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
PAYSTACK_SECRET_KEY=...
```

`PORT` is provided by Render automatically. Do not hardcode it.

### 5. Run migrations

`render.yaml` runs `bun run db:migrate` as a pre-deploy command so the Neon
schema is up to date before traffic reaches the new version. If your Render
plan does not support pre-deploy commands, remove that line and run the
migration once from the Render shell:

```bash
bun run db:migrate
```

### 6. Create the admin user

From the Render shell:

```bash
bun run admin:create
```

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the environment first. The script
refuses to fall back to default credentials when `NODE_ENV=production`.

### 7. Configure Paystack

Set the Paystack webhook URL to:

```
https://<your-service>.onrender.com/api/payments/webhook
```

The webhook verifies the `x-paystack-signature` header against the raw request
body, so the endpoint is mounted with `express.raw` before the JSON parser.

### 8. Verify the deployment

```bash
curl https://<your-service>.onrender.com/api/health
```

Then open `https://<your-service>.onrender.com/api-docs`.

### 9. Keep-alive cron job

Render free web services spin down after about 15 minutes without traffic. The
`render.yaml` file defines a cron job that calls `/api/health` every 7 minutes:

```yaml
- type: cron
  name: cloth-flex-health-check
  runtime: docker
  schedule: "*/7 * * * *"
  dockerCommand: bun run src/script/health-check.ts
```

Set `API_URL` on the cron service to your deployed API URL (the blueprint
defaults to `https://cloth-flex-api.onrender.com`). The script is
`src/script/health-check.ts` and can also be run locally:

```bash
API_URL=https://<your-service>.onrender.com bun run health:check
```

Cron jobs require a paid Render instance type. If you stay on the free plan,
use an external uptime monitor (UptimeRobot, cron-job.org, GitHub Actions) to
call `/api/health` every 7–14 minutes instead.

## Security notes

- Login tokens are stored in httpOnly cookies. In production the cookie is
  `Secure` and `SameSite=None`, which requires HTTPS and a correct
  `FRONTEND_URL` allowlist.
- `app.set("trust proxy", 1)` is enabled so secure cookies work behind
  Render's proxy.
- Passwords are hashed with bcrypt.
- Only admins can manage products, categories, and inventory, and list orders
  and customers.
- Secrets live only in environment variables and are never committed.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| `DATABASE_URL is not defined` | `.env` missing or the variable is not set on Render. |
| Cookies not set in production | `NODE_ENV` is not `production`, or the site is not served over HTTPS. |
| Browser blocked by CORS | `FRONTEND_URL` does not include the exact frontend origin. |
| Image upload fails | Cloudinary variables are missing or invalid. |
| Payment verification fails | `PAYSTACK_SECRET_KEY` is missing or the webhook URL is wrong. |
| Migration fails with a missing file | The `drizzle/` folder is not committed. |
| `bun: command not found` locally | Install Bun from <https://bun.sh>. |

## License

Private project. All rights reserved.
