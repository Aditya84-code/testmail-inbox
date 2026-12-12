# Testmail Inbox: Plan

A fast, dark, keyboard-first web mailbox (design: **Midnight Console**, see [DESIGN.md](DESIGN.md)) for one [testmail.app](https://testmail.app) namespace. It replaces reading raw JSON from the API. Emails are copied (synced) into a **Neon Postgres** database. Search, tag folders, read/starred state, and sign-in all run from that database. It is deployed on Vercel and protected by **Neon Auth** with a single user account.

## Decisions

| Topic | Decision |
|---|---|
| Hosting | Deployed on Vercel |
| Stack | Next.js (App Router) + TypeScript + Tailwind CSS |
| Database | **Neon Postgres** with Drizzle ORM (`pg` driver) |
| Neon is used for | 1) a synced copy of all emails, 2) read/unread/starred state, 3) authentication (Neon Auth) |
| Auth | **Neon Auth**, email + password, **one user only** (sign-up turned off, plus an allowlist check in the app) |
| Namespaces | One (set by env variable) |
| Read/starred | Stored in Neon, so it is the same on every device and browser |
| Volume | Large (1,000+ emails): pagination and search run in Postgres |
| v1 features | Core inbox, tags as folders + search, live updates, starring |

## What you get

### 1. Sign-in (Neon Auth, one user)
- A sign-in page with **email + password**, run by **Neon Auth**. Neon handles password hashing, sessions, and cookies. The user and session records live in the `neon_auth` schema of the same Neon database.
- **Only one user.** You create that account once in the Neon Console (or with a setup script), and **sign-up is turned off** in Neon Auth settings. So nobody else can register.
- **Second safeguard:** the app also checks that the signed-in user's email equals `ALLOWED_EMAIL`. Any other session is signed out and refused, even if an account was created somehow.
- Every page and API route needs a valid session, so emails, the testmail API key, and the database stay private.
- A sign-out button and a "forgot password" (password reset email) flow.
- If more people need access, they sign in with this same account.

### 2. Three-pane layout (Midnight Console: colours, fonts, and component rules are in [DESIGN.md](DESIGN.md))
```
┌──────────────────────────────────────────────────────────────────────┐
│ ☰  Testmail Inbox     [ 🔍 Search mail…                    ]   ⟳  ⎋ │
├────────────┬─────────────────────────────┬───────────────────────────┤
│ ✉ All mail │ ● ☆ Acme Bot  Verify you… 2m│ Verify your email      ☆  │
│ ● Unread 12│   ★ Stripe    Receipt #… 1h │ Acme Bot <no-reply@…>     │
│ ★ Starred 3│   ☆ GitHub    [repo] PR… 3h │ to: ns.signup@inbox…      │
│────────────│   …                         │ ───────────────────────── │
│ TAGS       │                             │ [HTML] [Text]             │
│ # signup  4│                             │  rendered email body      │
│ # reset   2│                             │ 📎 invoice.pdf (24 KB)    │
│ # orders 31│  ‹ 1–50 of 1,284 ›          │                           │
└────────────┴─────────────────────────────┴───────────────────────────┘
```
- **Sidebar:** All mail, Unread (count), Starred (count), and a **complete list of tags as folders** with exact counts. A testmail address looks like `namespace.TAG@inbox.testmail.app`, so each TAG works like a folder. The database holds every email, so no tag is missed.
- **Email list:** star toggle, sender name, subject, a text snippet, relative time ("2m", "Yesterday"), unread shown in bold, and a 📎 icon when there are attachments. 50 emails per page with previous/next.
- **Bulk actions:** select several emails with checkboxes, then mark them read or unread, or star or unstar them.
- **Reading pane:** subject, from, to, cc, full date, the tag as a chip, a star button, an **HTML / Plain text** toggle, and an attachments list with download links. Opening an email marks it as read.
- **Copy address button:** copies a tag's full address (`ns.tag@inbox.testmail.app`) to use in tests.
- Responsive: on mobile the list and the reading pane open one at a time.
- **⌘K / Ctrl+K command bar:** search emails, jump to a tag, type filters (`is:unread`, `tag:signup`, `has:attachment`), and run actions (copy address, refresh, sign out).
- Keyboard shortcuts: `j`/`k` next/previous, `Enter` open, `u` back to list, `s` star, `Shift+U` mark unread, `/` or `⌘K` search, `?` shortcuts sheet.

### 3. Search and filters (in Postgres)
- **Full-text search** over subject, sender, and **body text** uses a Postgres `tsvector` column with a GIN index, so it stays fast with many thousands of emails. Search syntax works like Google: `"exact phrase"`, `-exclude`, `or`.
- Partial matches on a sender or an address (`@stripe.com`, `no-reply`) use a `pg_trgm` index.
- Filters: tag, date range (today / 7 days / 30 days / custom), unread, starred, has attachments.
- The URL keeps the state (`/?tag=signup&q=verify&page=2`), so you can bookmark a view or share its link.

### 4. Live updates
- The browser polls `/api/emails` every **10 seconds**. Each poll first starts an **incremental sync**: the server asks testmail for emails newer than the newest one in Neon and saves them.
- New emails slide into the top of the list, unread counts update, and the tab title shows `(3) Testmail Inbox`.
- Read and starred changes made on another device or tab appear on the same 10-second cycle.
- Polling pauses while the browser tab is hidden. A manual ⟳ refresh button is also there.
- A **Vercel Cron** job runs the same sync on a schedule as a backup, so Neon stays up to date even when nobody has the app open.

### 5. Email history
- Emails stay in Neon **after testmail deletes them** at the end of your plan's retention period. You keep a searchable history.
- An optional `RETENTION_DAYS` setting removes old emails from Neon.
- Note: attachment **download links point to testmail**. They stop working once testmail deletes the email, even though the email text and metadata remain in Neon.

### 6. Safe email rendering
- HTML emails are cleaned with **DOMPurify** and shown in a **sandboxed iframe**. Email styles cannot break the app, and scripts never run.
- Links open in a new tab with `rel="noopener noreferrer"`.

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js 16** (App Router), **TypeScript** | UI and server API routes in one project, and Vercel supports it directly |
| Styling | **Tailwind CSS v4** + **shadcn/ui** (Radix), restyled to the [DESIGN.md](DESIGN.md) tokens | Accessible parts. The tokens map into Tailwind's `@theme` |
| Fonts | **Inter** + **JetBrains Mono** via `next/font` | UI text, plus mono for addresses, tags, and times |
| Command bar | **cmdk** (shadcn `Command`) | ⌘K search, filters, and actions |
| Icons | **lucide-react** | |
| Database | **Neon Postgres** via **`pg`** (node-postgres) + `attachDatabasePool` from `@vercel/functions` | Neon's recommended driver on Vercel Fluid compute; pooled `DATABASE_URL` for the app, `DATABASE_URL_UNPOOLED` for migrations |
| ORM / migrations | **Drizzle ORM** + **drizzle-kit** | Type-safe SQL and plain migrations, with good Neon support |
| Search | Postgres **full-text search** (`tsvector` + GIN) and **`pg_trgm`** | Fast body search, no separate search service |
| Data fetching | **TanStack Query** | Caching, pagination, polling (`refetchInterval`), and instant UI updates for read/star |
| testmail access | **JSON or GraphQL API**, called **only from the server** during sync | The API key never reaches the browser |
| Scheduled sync | **Vercel Cron** → `/api/sync` (protected by `CRON_SECRET`) | Keeps Neon current with nobody online |
| Validation | **zod** | Checks query parameters and testmail responses |
| Auth | **Neon Auth** (Neon's managed auth, built on Better Auth) via its Next.js SDK, plus Next.js **middleware** | Users and sessions live in your Neon database, with no separate auth service to run. It also supports Neon branches, so each preview deployment gets its own auth data |
| HTML safety | **isomorphic-dompurify** + sandboxed `<iframe srcdoc>` | |
| Dates | **date-fns** | Relative times |
| Testing | **Vitest** (sync mapping, search queries) + **Playwright** (one login → inbox → open → star test) | |
| Deploy | **Vercel** + **Neon Vercel integration** | The integration sets `DATABASE_URL` and can give each preview deployment its own Neon branch |

### Environment variables
```
TESTMAIL_API_KEY=...        # from the testmail.app console
TESTMAIL_NAMESPACE=...      # e.g. "abc12"
DATABASE_URL=...            # Neon connection string (pooled)
NEON_AUTH_BASE_URL=...      # Neon Auth endpoint, from the Neon Console (Auth tab)
                            # (exact variable names follow the Neon Auth SDK docs; checked in phase 1)
ALLOWED_EMAIL=...           # the single account allowed in
CRON_SECRET=...             # protects /api/sync from outside calls
POLL_INTERVAL_MS=10000      # optional
RETENTION_DAYS=             # optional; empty = keep forever
```

## Architecture

```
Browser (React UI)
   │  sign-in ───────────────────►  Neon Auth  (users + sessions in neon_auth schema)
   │  /api/emails, /api/tags, PATCH /api/emails/:id
   │  (middleware checks the Neon Auth session + ALLOWED_EMAIL)
   ▼
Next.js API routes (Vercel serverless)
   │  reads/writes ───────────────►  Neon Postgres
   │                                   emails, sync_state, neon_auth.*
   │  incremental sync (on poll + Vercel Cron)
   ▼
api.testmail.app  ──new emails──►  saved to Neon
```

### Database schema (Drizzle)
```
emails
  id               text  primary key        -- testmail's email id
  namespace        text
  tag              text  (indexed)
  received_at      timestamptz (indexed, desc)
  from_name        text
  from_address     text  (trigram index)
  to_addresses     jsonb
  cc_addresses     jsonb
  subject          text
  text_body        text
  html_body        text
  attachments      jsonb                     -- filename, type, size, downloadUrl
  has_attachments  boolean
  is_read          boolean default false
  is_starred       boolean default false
  read_at          timestamptz
  search           tsvector GENERATED (subject + from + text_body), GIN index
  raw              jsonb                     -- full original testmail JSON
  synced_at        timestamptz default now()

sync_state
  id               int primary key (single row)
  last_received_at timestamptz               -- newest email synced so far
  last_run_at      timestamptz
  last_error       text
```

### How sync works
1. Take a Postgres **advisory lock**, so only one sync runs at a time even when several tabs or devices poll together. Skip if the last sync finished under 5 seconds ago.
2. Ask testmail for emails with `timestamp_from = last_received_at`, 100 per page, and page through them with `offset`.
3. **Upsert** each email (`ON CONFLICT (id) DO NOTHING`), so a resync never resets read or starred state.
4. Update `sync_state`. Any error is saved and shown as a small banner in the app.
5. **First run / backfill:** a script (`npm run sync:backfill`) imports everything testmail still holds.

### Project structure
```
testmailbox/
├─ app/
│  ├─ auth/[path]/page.tsx      # Neon Auth sign-in / forgot-password pages
│  ├─ (mail)/layout.tsx         # header + sidebar shell
│  ├─ (mail)/page.tsx           # list + reading pane
│  └─ api/
│     ├─ auth/[...path]/route.ts# Neon Auth handler (sessions, sign-in, sign-out)
│     ├─ emails/route.ts        # GET: list, search, filters (syncs first)
│     ├─ emails/[id]/route.ts   # GET one email · PATCH read/starred
│     ├─ emails/bulk/route.ts   # PATCH many emails at once
│     ├─ tags/route.ts          # GET: tags + counts (SQL GROUP BY)
│     └─ sync/route.ts          # POST: Vercel Cron target
├─ components/                  # Sidebar, EmailList, EmailRow, ReadingPane, EmailFrame, SearchBar…
├─ db/
│  ├─ schema.ts                 # Drizzle tables
│  ├─ client.ts                 # Neon connection
│  └─ migrations/
├─ lib/
│  ├─ testmail.ts               # testmail API client + types
│  ├─ sync.ts                   # incremental sync logic
│  ├─ search.ts                 # builds the search + filter SQL
│  └─ auth.ts                   # Neon Auth client + requireUser() (checks ALLOWED_EMAIL)
├─ scripts/backfill.ts
├─ middleware.ts                # protects everything except /auth/* and /api/sync
├─ vercel.json                  # cron schedule
├─ drizzle.config.ts
├─ .env.example
└─ README.md                    # setup, Neon, and Vercel deploy steps
```

## Build phases

1. **Check the APIs:** call testmail with your key. Confirm the email fields, attachment download URLs, the largest page size, and how `timestamp_from` paging works. Also check the current Neon Auth Next.js SDK (package name, env variables, and the setting that turns off sign-up).
2. **Scaffold:** Next.js, Tailwind, and shadcn/ui, plus env handling and `.env.example`. Turn the DESIGN.md tokens into CSS variables and the Tailwind theme, load the fonts, and add a `CLAUDE.md` that includes `@DESIGN.md`.
3. **Database:** create the Neon project, the Drizzle schema, migrations (with the `pg_trgm` extension and indexes), and the DB client.
4. **Sync:** `lib/sync.ts`, the advisory lock, the backfill script, and `/api/sync` with Vercel Cron.
5. **Auth:** turn on Neon Auth in the Neon project, create the single user, turn off sign-up, add the SDK handler, sign-in pages, middleware, the `ALLOWED_EMAIL` check, and sign-out.
6. **Server API:** list, search, and filter queries, tags with counts, PATCH for read/star (single and bulk).
7. **UI:** three-pane layout, list, reading pane, HTML/text toggle, attachments, pagination, star and read actions with instant updates.
8. **Tags + search:** sidebar folders with counts, search box, filters, state in the URL.
9. **Live updates:** polling with sync, new-email animation, unread counts, tab title, sync error banner.
10. **Polish:** keyboard shortcuts, bulk select, mobile layout, empty, loading, and error states.
11. **Tests + deploy:** Vitest and Playwright, README, Neon Vercel integration, Vercel deploy, first backfill.

## Known limits and risks
- **One account.** If several people sign in with it, they share one read/starred state and one password. To revoke access, change the password in the Neon Console, which also lets you end existing sessions.
- **Neon Auth is fairly new.** Its SDK and settings have changed in the past, so phase 1 checks the current docs before any code is written.
- **Attachments** are not copied into Neon. Download links stop working once testmail deletes the email. If that matters later, files could go to Vercel Blob or S3.
- **Vercel Cron frequency:** on the Hobby (free) plan, cron runs at most **once a day**. Pro allows every minute. This matters little, because every poll from an open browser also runs a sync. The cron job only covers times when nobody has the app open.
- **Sync delay:** a new email shows up within about 10 seconds plus the time testmail takes to receive it.
- **Neon free tier** has storage limits (0.5 GB at the time of writing). HTML email bodies can be large, so `RETENTION_DAYS` is there to cap growth if needed.
- **Neon cold starts:** a free-tier database that has been idle may add ~0.5–1 s to the first request.
- testmail **rate limits** depend on your plan. Sync pages through results carefully and backs off when a limit is hit.

## Not in v1 (possible later)
Raw JSON/headers view, light theme (v1 is dark only), more user accounts with per-user read state (Neon Auth already supports this), attachment storage (Vercel Blob), several namespaces, Google/GitHub sign-in through Neon Auth, activity log, deleting emails.

# NEON SETUP
Set up this app on Neon.
1. `npm i -g neon@latest`. If that fails, use `npx neon@latest` in place of `neon`.
   If a neon command opens a browser sign-in, tell me to finish it there. If that times out or fails, ask me to run `neon login`, then retry.
2. In the project root:
   neon init -y --org-id org-delicate-heart-38919128 --project-id wild-bonus-66625048 --branch production --services postgres,auth,object-storage
3. `neon deploy`. It provisions the services in neon.ts and pulls their env vars into `.env.local` (or `.env` if it exists).
4. Wire each service into the app's code using those env vars. Consult the installed Neon agent skills for best practices, e.g., what database driver to use given the app architecture and hosting runtime.
5. Prove it works: `npm run build` must pass, then start the app, each wired service must be tested to prove it works end to end.
6. Report what changed, the command output that proves step 5, and anything that failed.