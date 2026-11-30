# Japan 2027 🌸

A private trip planner for our Japan trip (Tokyo → Kyoto → Osaka → Tokyo, May 2027): a day-by-day itinerary with booking status, stays, real Google routes for each day, and a budget that tracks what's booked against what we planned.

Live at **https://japan-trip-pi-snowy.vercel.app**. You need an invite to see anything (see [Access](#access)).

## Features

| Page | What it does |
| --- | --- |
| **Itinerary** | Every day grouped by where we're staying. **+ Add** (top right, or *Add to this day*) adds an event with a Google place search, so it shows up on the map. Each event has a status (Booked / To book / Idea / No booking) you can change, confirmations or receipts can be attached, and events can be deleted. A "Needs booking" list sits at the top. |
| **Map** | *Whole trip*: a Google map with every stay and stop. *A single day*: Google's real route for each leg (trains with lines and transfers, or walking), one leg at a time, with an "Open in Google Maps" link. |
| **Stays** | One card per hotel/Airbnb: dates, check-in/out times, address, confirmation code, host phone, price, and attached files. |
| **Budget** | Booked vs. planned per category, a Per person / For 2 toggle, editable planned amounts, and expenses in CAD, USD or JPY (converted at the day's rate). |
| **Access** | Owners approve or deny access requests and manage who can see the trip. |

**On phones** the app switches to its own layout: a bottom tab bar (with a *More* sheet for account and Access), a swipeable day strip and a full-height map with one leg at a time on the Map page, and stacked rows on the Itinerary and Budget. It can be added to the home screen.

## Stack

- **Next.js 16** (App Router, Cache Components) + **React 19** + **Tailwind CSS 4**, written in TypeScript
- **Neon**:
  - **Postgres** via Drizzle ORM and `node-postgres`, with the pool attached to Vercel Fluid compute
  - **Object Storage** (private `uploads` bucket) for attachments
  - **Neon Auth** for emailed-code sign-in
- **Google Maps**: Embed API for day routes (free), Maps JavaScript API for the whole-trip view, and Places API (New) autocomplete when adding events, all on one referrer-restricted key
- **Vercel** for hosting. PRs get preview deploys; merging to `main` deploys production.
- UI styled after [Attio](https://attio.com) (Inter only, light grays) with a light-pink accent

## How it's put together

```
src/
  app/
    (app)/            # signed-in pages: itinerary, map, stays, budget, access
    auth/sign-in/     # email-code sign-in + request-access form (public)
    api/auth/[...path]# Neon Auth proxy: only email-code sign-in, only for members
    api/files/[id]    # member-only download → short-lived presigned URL
    actions.ts        # statuses, attachments (server actions)
  components/         # Sidebar, TripMap, StatusPill, Sakura icon, …
  db/                 # Drizzle schema + pool
  lib/
    auth/             # Neon Auth server/client, member checks, email normalizing
    data.ts           # getTrip(): one cached read of the whole trip
    storage.ts        # Neon bucket client (created lazily)
    fx.ts             # CAD exchange rates (Frankfurter / ECB)
  proxy.ts            # gate: signed in AND in the members table, for every request
scripts/
  seed.ts             # full reseed from trip-data.local.ts (destructive)
  seed-expenses.ts    # add booked costs as expenses (non-destructive)
  trip-data.local.ts  # PRIVATE trip data — gitignored, not in this repo
drizzle/              # SQL migrations
neon.ts               # Neon services for this project (Postgres, bucket, auth)
```

### Data
All trip data lives in Neon Postgres. `getTrip()` reads it all at once and caches it under the `trip` tag, and every write calls `updateTag("trip")`.

Booking details (addresses, confirmation codes, host phones, prices) are **not in this repo**. They live in the database and in the gitignored `scripts/trip-data.local.ts`, which only the seed scripts use.

### Access
Sign-in is a 6-digit code emailed by Neon Auth; there are no passwords. **The `members` table decides who can see the trip**, not Neon Auth sign-up:

- `src/proxy.ts` checks for a session **and** membership on every request. Server actions and the file route check again.
- `/api/auth` only sends codes to members and blocks password, social and magic-link sign-in.
- Non-members can submit an access request. Owners approve or deny it on **/access**.
- Gmail addresses are compared with dots and `+tags` ignored.

### Maps
Google's Routes API returns **no transit routes in Japan**: the Google Maps app's Japanese rail data isn't licensed for developer APIs. The Maps **Embed** API does draw Google's own train routes, but only one origin → destination at a time, so each day is shown leg by leg.

## Local development

Prereqs: Node 22+, the [Neon CLI](https://neon.com/docs/cli) (`npm i -g neon`), and access to the Neon project.

```bash
npm install
neon login            # once
neon env pull         # writes DATABASE_URL, AWS_*, NEON_AUTH_* into .env.local
npm run dev
```

Add the variables Neon doesn't write to `.env.local` yourself:

| Variable | Purpose |
| --- | --- |
| `NEON_AUTH_COOKIE_SECRET` | Session cookie secret, 32+ chars (`openssl rand -base64 32`) |
| `NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY` | Google key allowed for the Maps Embed, Maps JavaScript and Places (New) APIs, restricted to the production site and localhost:3000 / 3123 |

On **Vercel**, storage credentials are named `NEON_STORAGE_ENDPOINT`, `NEON_STORAGE_REGION`, `NEON_STORAGE_ACCESS_KEY_ID` and `NEON_STORAGE_SECRET_ACCESS_KEY`, because Vercel reserves the `AWS_*` names. The code reads `NEON_STORAGE_*` first and falls back to `AWS_*` locally.

### Database scripts

| Command | What it does |
| --- | --- |
| `npm run db:generate` | Create a migration from changes to `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations (uses the direct, non-pooled URL) |
| `npm run db:seed` | ⚠️ **Wipes** stays, events, budget, expenses and attachments, then reloads them from `scripts/trip-data.local.ts`. Statuses changed in the app are lost. |
| `npx tsx scripts/seed-expenses.ts` | Adds booked costs as expenses; skips ones that already exist |

## Shipping changes

Work on a branch and open a PR. Vercel builds a preview for each PR, and merging to `main` deploys production. Note that previews use the same Neon branch as production, so run migrations carefully and keep them additive.

## Known limits
- **Editing in the app** covers adding and deleting events, statuses, attachments, budget amounts, expenses and members. Editing an existing event's details, and stays, still happen in the database. Events added in the app aren't in the seed file, so `npm run db:seed` would wipe them.
- **Sign-in codes** use Neon's shared email sender, which is fine for a few people. Use custom SMTP if it ever needs to be more reliable.
- **Train times** for May 2027 aren't published yet. Google shows the typical route; check departure times closer to the trip.
- **Pin style:** the whole-trip map uses classic Google markers (deprecated but supported, with 12 months' notice before removal).
