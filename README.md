# Testmail Inbox

A fast, dark, keyboard-first mailbox for one [testmail.app](https://testmail.app) namespace. Emails are synced into Neon Postgres; sign-in uses Neon Auth with a single user. See `docs/PLAN.md`.

## Setup

1. `npm install`
2. Copy `.env.example` to `.env` and fill it in (see below). `neon deploy` fills the Neon variables.
3. Run the migrations: `npm run db:migrate` (generate new ones with `npm run db:generate`).
4. `npm run dev`, then open http://localhost:3000.

## Environment variables

| Name | Purpose |
|---|---|
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Neon connection strings (pooled for the app, direct for migrations) |
| `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL`, `NEON_AUTH_COOKIE_SECRET` | Neon Auth |
| `NEON_BRANCH`, `NEON_BRANCH_ID`, `NEON_FUNCTION_HOST_SUFFIX`, `AWS_*` | Written by Neon |
| `TESTMAIL_API_KEY`, `TESTMAIL_NAMESPACE` | From the testmail.app console |
| `ALLOWED_EMAIL` | The one account allowed in |
| `CRON_SECRET` | Protects `/api/sync`; Vercel Cron sends it as `Authorization: Bearer ...` |
| `NEXT_PUBLIC_POLL_INTERVAL_MS`, `POLL_INTERVAL_MS` | Optional, default 10000 |
| `RETENTION_DAYS` | Optional; empty keeps all email |

## Single user (Neon Auth)

1. In the Neon Console, open your project, then Auth. Create one user with the email you set as `ALLOWED_EMAIL`.
2. In Auth settings, turn **sign-up off** so nobody else can register.
3. Under trusted domains, add `http://localhost:3000` and your Vercel domain (for example `https://your-app.vercel.app`).

## Backfill

Import everything testmail still holds (no time limit):

```
npm run sync:backfill
```

It reads `.env`. Safe to re-run: existing rows, read and starred state are never overwritten.

## Sync

Each poll of `GET /api/emails` runs an incremental sync (advisory-locked, at most once per 5 seconds, about 8 s budget). `/api/sync` (GET or POST, bearer `CRON_SECRET`) is the cron target; it is excluded from the session check in `proxy.ts` and returns 401 without the secret.

## Deploy on Vercel

1. Import the repo, and add the Neon integration (sets `DATABASE_URL`).
2. Add the other env variables above, including a long random `CRON_SECRET` (Vercel sends it to cron jobs automatically).
3. Run migrations against the production database, deploy, then run the backfill locally against it.
4. `vercel.json` schedules `/api/sync` with `0 6 * * *`: once a day, which is the most the Hobby plan allows. On Pro you can change it to `*/10 * * * *`. Open browsers also sync on every poll.

## Scripts

`npm run dev | build | start | lint | test | db:generate | db:migrate | sync:backfill`
