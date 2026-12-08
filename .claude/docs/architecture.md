# Architecture

## Routing
- `/` → `src/app/page.tsx` (client redirect to `/bn`); `next.config.ts` also
  redirects `/` → `/bn` when `Accept-Language` contains `bn`.
- Locale config: `src/i18n.ts` (locales `bn`, `en`; default `bn`), loaded by
  the next-intl plugin in `next.config.ts`. Messages: `src/messages/{bn,en}.json`.
- `src/proxy.ts`: next-intl middleware (Next 16 calls middleware "proxy";
  matcher `/` and `/(bn|en)/:path*`).
- `src/app/layout.tsx`: root `<html>/<body>`, global metadata, `<Analytics />`.
- `src/app/[locale]/layout.tsx`: validates locale, SEO metadata,
  fonts (Noto Sans Bengali / Inter via `next/font`), `NextIntlClientProvider`,
  Header + `<main>` + Footer. `LocaleDocumentAttributes` (client) sets
  `<html lang>` and font class at runtime.

### Public pages — `src/app/[locale]/`
| Path | File | Notes |
|---|---|---|
| `/` | `page.tsx` | Home: Hero → Facebook button → Projects → DarulQarar → MarkazActivity → DonatorForm → EventsSection → StatsSection → MosqueMap → PrayerCard |
| `/projects` | `projects/page.tsx` | Reuses `home/Projects` |
| `/markaz-activity` | `markaz-activity/page.tsx` | |
| `/donator` | `donator/page.tsx` | |
| `/monthly-donate` | `monthly-donate/{page,MonthlyDonate}.tsx` | POST `/api/donation` |
| `/volunteer` | `volunteer/page.tsx` (largest page, ~600 lines) | POST `/api/volunteer` |
| `/events`, `/events/[slug]` | `events/…` | GET `/api/events?published=true`; body rendered by `LexicalRenderer` |
| `/contact`, `/about` | | about link commented out of nav |
| `/under-development` | | placeholder target for unfinished links |

Unused home components (imported nowhere / commented out): `NavigationCards`,
`LatestUpdates`, `CallToAction`.

### Admin — `src/app/admin/` (see admin-and-api.md)
`login` (one login: admins and approved volunteers), `register`, `verify-email`,
`pending`, `dashboard` (admins), `volunteer` (volunteer panel; `writer` redirects here). Own layout with
`AdminSessionProvider` (next-auth `SessionProvider`) and `AdminHeader`
(sticky 4rem top bar: logo, View site, signed-in user, Logout). Admin pages
size themselves with `min-h-[calc(100vh-4rem)]`; `<main>` has no padding.

## Data flow
Client form → `fetch('/api/...')` → route handler → `src/lib/db.ts` helper →
mongoose model (`src/lib/models.ts`) → MongoDB. Connection is cached on
`global.__mongooseClient__` (`src/lib/mongoose.ts`). If `MONGO_URI`/`MONGODB_URI`
is missing, list helpers return `[]` and write helpers throw.

The function named `appendDonationToSheet` in db.ts actually writes to
MongoDB (legacy name from a removed Google Sheets integration).

## Lexical editor (events)
`src/components/LexicalEditor.tsx` + `plugins/*` (Toolbar, Images, Video,
Audio, Media) + `nodes/*` (custom Image/Video/Audio nodes) + `modals/*`.
Event `content` is stored as Lexical JSON string; `LexicalRenderer.tsx` renders it.
The editor loads the saved body through `initialConfig.editorState`
(`toInitialEditorState`: Lexical JSON as-is, plain text → paragraphs). Before
2026-12-08 it ignored `initialContent`, so editing started blank and saving wiped
the body. EventForm now asks for confirmation before saving an empty body over
a non-empty one (`hasBody`).

## Env vars (names only — values in `.env.local`, never commit)
`MONGODB_URI` (or `MONGO_URI`), `NEXT_PUBLIC_SITE_URL`, `NEXTAUTH_URL`,
`NEXTAUTH_SECRET`, `CRON_SECRET` (≥16 chars, Vercel Cron auth), `EMAIL_SERVER`, `EMAIL_PORT`, `EMAIL_FROM`, `APP_PASSWORD`,
`ADMIN_MANUAL_SECRET`, `ADMIN_NOTIFY_EMAIL` (optional; admin inbox for all notifications,
default aidnewmuslim@gmail.com in `src/lib/writer-mail.ts`; old name
`VOLUNTEER_NOTIFY_EMAIL` still read), `GOOGLE_*` (sheets/oauth, currently unused),
`UPLOADTHING_*` (unused).

## Static assets
- Logo: `public/images/DIBLogo.png` (Header/Footer import it from `public/`),
  duplicate at `src/lib/images/DIBLogo.png` (Hero imports via `@/lib/images`).
- Other images: `src/lib/images/{complexImage,darulQarar,donate}.png`.
- `public/og-image.png`, `public/manifest.json`, `public/images/islamic-pattern.svg`.

## Keep-alive cron (MongoDB Atlas Free tier)
Atlas pauses a Free cluster after 30 days with zero connections (was 60 until
Nov 2025; warning email 7 days before). `vercel.json` schedules
`/api/cron/keep-alive` daily at 21:00 UTC (03:00 Bangladesh); it pings the DB
and counts events. Needs `CRON_SECRET` in Vercel (Vercel sends
`Authorization: Bearer <CRON_SECRET>`; route returns 503 if unset, 401 if wrong).
Hobby plan allows cron at most once a day; runs only on production deployments.
