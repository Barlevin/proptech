# Deploying the HomeMatch demo

One container serves both the web app and the API on a single port (`4000` by default).
On start it applies database migrations, seeds demo data **only if the database is empty**, and starts the server.

## What the host needs

- **Docker** (recommended) or **Node.js 20+** with pnpm 9 (`corepack enable`).
- **PostgreSQL 14+ with the PostGIS extension available** (Neon, Supabase, Railway, RDS, or the `postgis/postgis` image).
- **HTTPS** in front of the app. Login cookies are `Secure` in production.
- Optional: a persistent volume at `/app/apps/api/uploads` so photos uploaded during the demo survive redeploys.
  The seeded listings use Unsplash URLs and don't need it.

## Environment variables

See `apps/api/.env.production.example`. The required ones:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | `postgresql://USER:PASSWORD@HOST:5432/DB?schema=public` |
| `WEB_ORIGIN` | Public URL of the demo, e.g. `https://demo.homematch.co.il` |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `OTP_PEPPER`, `PAYMENT_WEBHOOK_SECRET` | Different long random strings |
| `DEMO_MODE` | `true`: shows the SMS code on screen and enables the mock ₪400 checkout |

Generate the four secrets with:

```sh
node -e "for (const k of ['JWT_ACCESS_SECRET','JWT_REFRESH_SECRET','OTP_PEPPER','PAYMENT_WEBHOOK_SECRET']) console.log(k + '=' + require('crypto').randomBytes(32).toString('hex'))"
```

## Option A: Docker

```sh
docker build -t homematch-demo .
docker run -d --name homematch -p 80:4000 --env-file .env.demo -v homematch-uploads:/app/apps/api/uploads homematch-demo
```

Most platforms (Render, Railway, Fly.io, Coolify, DigitalOcean App Platform) detect the `Dockerfile` automatically.
Set the variables in their dashboard and expose port `4000`.

## Option B: Plain Node.js

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm --filter @proptech/api exec prisma generate
pnpm build
cd apps/api
NODE_ENV=production pnpm start:demo
```

The process must run from `apps/api`: it serves the web build from `../web/dist`.

## Demo accounts

Log in with any of these numbers. The 6-digit code appears on screen; tap it to fill it in.

| Role | Phone |
| --- | --- |
| Buyer (has matches and a paid lead) | 050-2222222 |
| Seller (has a listing with interested buyers) | 050-1111111 |
| Admin | 050-0000000 |

Any other number creates a new account, so viewers can try the onboarding themselves.

## Resetting the demo data

This **wipes the database** and re-seeds it:

```sh
# Docker
docker exec -it homematch pnpm exec tsx prisma/seed.ts
# Node
cd apps/api && pnpm exec tsx prisma/seed.ts
```

## Before a real launch

Set `DEMO_MODE=false` and replace the mock SMS, payment, and storage providers in `apps/api/src/providers/`.
