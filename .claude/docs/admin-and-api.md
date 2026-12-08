# Admin panel, auth, API, DB

## Admin guard (use this for every admin-only route)
`src/lib/admin-guard.ts`:
- `requireAdmin()` → `{ email }` or `{ error }` (401 not signed in / 403 not admin).
  Usage: `const guard = await requireAdmin(); if (guard.error) return guard.error;`
- `getAdminEmail()` → email or null (for routes that are public but show more to admins).
- `requireWriter()` → `{ email (lowercase), name }` or `{ error }`; approved volunteer with `canWrite`.
- `getVolunteerEmail()` → email if the signed-in user's role is `volunteer`, else null.
Role is checked **in the DB** each request, not from the JWT.
`authOptions` lives in `src/lib/auth.ts` (route file only re-exports the handler;
Next route files may not export other values).

## Auth (`src/lib/auth.ts`, handler in `src/app/api/auth/[...nextauth]/route.ts`)
- NextAuth v4, **EmailProvider** (magic link via nodemailer/Gmail SMTP),
  MongoDBAdapter, JWT sessions (30 days).
- **One login for admins and volunteers** (`/admin/login`). `getUserRole(email)`
  in `db.ts` decides: `Admin` doc role `admin`/`requested` → that role; else an
  approved `Volunteer` with that email → `volunteer`; a not-approved one →
  `volunteer-pending`. `signIn` allows admin/requested/volunteer;
  volunteer-pending is sent to `/admin/login?error=VolunteerPending` (LoginForm
  shows a Bangla message; `AccessDenied` = unknown email). `jwt` callback re-reads the role from the DB on every
  call (`getAdminRole`), so approvals/removals apply without re-login;
  `session` exposes `session.user.role`. Dashboard signs out any role other
  than `admin`/`requested`.
- Pages: signIn `/admin/login`, verifyRequest `/admin/verify-email`.
- Dashboard (`admin/dashboard/page.tsx`, client) redirects: unauthenticated →
  `/admin/login`; role `requested` → `/admin/pending`; role `volunteer` → `/admin/volunteer` (profile + "আমার লেখা" if `canWrite`;
  `/admin/writer` redirects there).
- Admin flow (**invite-only**): an admin creates a one-time link in Dashboard →
  Invite Links (`/admin/register?invite=<token>`, valid 7 days) → the new person
  fills `/admin/register` → POST `/api/admin/request-admin` atomically marks the
  invite used and creates a `requested` admin (`invitedBy` = link creator) →
  an existing admin approves under Requested Admin → login by email link.
  Without a usable invite, request-admin returns 403 `INVALID_INVITE`.
  Invite helpers: `src/lib/admin-invite.ts` (DB stores only a SHA-256 hash of
  the token, so a link can be copied only right after it's created).

## Volunteer writers (blog posts with admin review)
- Writing permission is a flag on an **approved** volunteer: `Volunteer.canWrite`
  (`writeGrantedBy`, `writeGrantedAt`). Admin gives/removes it in Dashboard →
  Writers or in the volunteer's detail modal; giving it emails the volunteer.
  Removing it keeps their login (still a volunteer) and their posts.
  Deleting the Volunteer row ends their login.
- Legacy: writers used to be `Admin` docs with role `writer`. `migrateLegacyWriter()`
  (db.ts) turns them into approved volunteers with `canWrite` — run on their next
  login/role check and whenever `GET /api/admin/writers` loads.
- Writer posts are `Event` docs with `authorRole: 'writer'`, `createdBy` =
  writer email (lowercase), `authorName`. They are **never published by the
  writer**: `reviewStatus` `draft` (private to the writer, hidden from the admin
  list) → `pending` (submitted) → admin either publishes (`approved`, email to
  writer) or sends back with a note (`rejected` + `reviewNote`, email). Admin can
  edit or delete them like any event (EventForm shows a purple author banner and
  a "ফেরত পাঠান" button). Writers can edit/delete only unpublished own posts;
  unpublishing an approved post puts it back to `pending`.
- EventsManager shows a "রিভিউর অপেক্ষায়" box (`/api/events?published=false&review=pending`).
- Public event page shows "লেখক: <authorName>" for writer posts. Public event
  APIs strip `createdBy`, `reviewNote`, `reviewedBy`.
- Emails: `src/lib/writer-mail.ts` — `notifyAdmins(subject, lines, details, target)`
  sends to `adminNotifyEmail()` with a login button that returns to `target`; `sendNoticeMail(to, subject, lines, { button, extraHtml })`
  (generic Bangla notice, never throws; also used for volunteer emails),
  `sendWriterMail` (same with a login button), `siteBaseUrl()`.

## Admin email notifications (to ADMIN_NOTIFY_EMAIL)
Sent (awaited, never throw, failures logged with the SMTP code) on: new volunteer
application · new admin registration (request-admin) · volunteer blog post
entering review (`notifyPostSubmitted`, also on resubmit after send-back) ·
donation form. **Any new public form or user action an admin must act on should
call `notifyAdmins` too.** Dashboard → Email (`EmailSettings`) shows whether
Gmail login works and sends a test. Gmail error 535 = App Password rejected:
make a new one (2-Step Verification on) and set `APP_PASSWORD` locally and in Vercel.

## Dashboard sections (`AdminSidebar` keys → component)
`requested` → RequestedAdmin (Approve / Reject) · `other` → OtherAdmin (DB list, Remove) · `invites` → AdminInvites · `events` → EventsManager
(+ EventForm with LexicalEditor; `mode="writer"` is reused by `/admin/volunteer`) · `writers` → WritersManager · `email` → EmailSettings · `volunteers` → VolunteersTable (tabs
Waiting approval / Approved / All with counts, search, Call button logs the call;
row opens VolunteerDetailModal: all form answers, notes history + add note,
call history, Approve / Cancel approval, Mark contacted, Allow blog writing, Delete).
Dashboard reads `?section=` and `?volunteer=<id>` on load (email links).
`/admin/login?callbackUrl=/admin/...` returns there after login (only `/admin/`
paths accepted; `redirect` callback also accepts relative URLs) · `monthly` / `yearly` → DonatorsTable(period).

## API routes (`src/app/api/`)
| Route | Method | Purpose | Auth check |
|---|---|---|---|
| `donation` | POST | public donation form → Donator (whitelisted fields) + admin notice | public, rate-limited 5/10 min/IP |
| `volunteer` | POST | public volunteer form → Volunteer (whitelisted fields, status `pending`) + admin notice (login link opens this volunteer) | public, rate-limited 5/10 min/IP |
| `events` | GET | list (`published`, `page`, `limit`, `review=pending`); drafts only for admin + `published=false` (writer `draft`s excluded) | getAdminEmail |
| `events` | POST | create event (`createdBy` = admin email) | requireAdmin |
| `events/[id]` | GET/PUT/DELETE | single event; drafts hidden from non-admins. PUT `{ reject: true, reviewNote }` sends a writer post back | GET getAdminEmail, PUT/DELETE requireAdmin |
| `writer/posts` | GET/POST | own posts / new post (`submit: true` → pending) | requireWriter |
| `writer/posts/[id]` | GET/PUT/DELETE | own unpublished post only | requireWriter |
| `admin/writers` | GET/POST/DELETE | list volunteers with canWrite / give `{ volunteerId }` (must be approved) / remove `?id=` (or `?email=`) | requireAdmin |
| `volunteer/me` | GET | signed-in volunteer's profile + canWrite | getVolunteerEmail |
| `admin/list-admins` | GET | | requireAdmin |
| `admin/approve-admin` | POST | approve an existing `requested` account (no upsert) + email | requireAdmin |
| `admin/remove-admin` | POST | delete an admin or pending request (`{ email }`); not yourself, not the last admin | requireAdmin |
| `admin/request-admin` | POST | create requested admin; needs `invite` token, consumes it | valid invite, rate-limited 5/10 min/IP |
| `admin/invites` | GET/POST/DELETE | list / create one-time link (returns raw token once) / revoke `?id=` | requireAdmin |
| `admin/invite-status?token=` | GET | `{ valid }` for the register page | public, rate-limited 30/10 min/IP |
| `admin/manual-approve` | POST | approve an existing registration with `ADMIN_MANUAL_SECRET` (disabled if unset/<16 chars; timing-safe compare) | secret |
| `admin/list-volunteers` | GET | all form fields + latest note + noteCount | requireAdmin |
| `admin/volunteers/[id]` | GET/PATCH/DELETE | detail with notes + calls / `{ contacted }`, `{ approve: true }` (emails the volunteer once) or `{ approve: false }` (cancel: back to pending, canWrite off, login stops, no email) / delete with its notes + calls | requireAdmin |
| `admin/list-donators?period=monthly\|yearly` | GET | | requireAdmin |
| `admin/add-note` | POST | Note (author = admin email, set server-side) | requireAdmin |
| `admin/log-call` | POST | Call log + toggle `contacted` (by = admin email) | requireAdmin |
| `admin/email-test` | GET/POST | SMTP login check (sends nothing) / send a test notice; errors explained in Bangla | requireAdmin |
| `cron/keep-alive` | GET | daily DB ping so Atlas Free never pauses (vercel.json cron) | `Bearer CRON_SECRET` |
| `admin/seed-db` | POST | creates `admin@dibd.com` master admin | only when Admin collection is empty |

## Models (`src/lib/models.ts`, mongoose)
- **Admin**: name, email (unique), role (`requested`|`admin`; legacy `writer` gets migrated), access[], requestedAt, invitedBy
- **RateLimit**: key (`name:ip:window`), count, expiresAt (TTL index) — used by `src/lib/rate-limit.ts`
- **AdminInvite**: tokenHash (unique), note, createdBy, createdAt, expiresAt,
  usedAt, usedByEmail, revokedAt
- **Volunteer**: name, email, phone, contacted, age, location, profession,
  skills, availability, experience, references, message, submittedAt,
  status (`pending`|`approved`; missing = pending), approvedAt, approvedBy,
  canWrite, writeGrantedBy, writeGrantedAt. Approved = can sign in.
- **Donator**: name, address, mobile, contacted, donationType (contains
  "monthly"/"yearly"), amount, comment, submittedAt
- **Note**: kind (`volunteer`|`donator`|`admin`), refId, note, author, createdAt
- **Call**: kind, refId, phone, by, at
- **Event**: title, slug (unique, ASCII), oldSlugs (previous slugs), content
  (Lexical JSON), excerpt, eventDate, location, image, published, createdBy,
  authorRole (`admin`|`writer`), authorName, reviewStatus, reviewNote,
  reviewedBy, submittedAt, createdAt, updatedAt

Event slugs: `src/lib/slug.ts` `slugify()` romanizes Bangla titles to ASCII
(`আমলে অগ্রসর … ২০২৫` → `amle-ogrosor-…-2025`). POST/PUT always run the slug
through `makeUniqueEventSlug()` (`src/lib/event-slug.ts`: slugify, fall back to
title, add `-2`, `-3` if taken), so slug is optional in the request. PUT pushes
the previous slug into `oldSlugs`; `/[locale]/events/[slug]` permanently
redirects an old slug to the current one. Old Bangla-slug events get migrated
by opening them in the admin form and saving (list shows an amber badge).

DB helpers in `src/lib/db.ts`: addAdminRequest, listAdmins, getAdminRole, approveAdmin,
appendNote, logCall, submitVolunteerForm, appendDonationToSheet (writes Mongo),
listVolunteers, listDonators. Event CRUD is inline in the events routes.

User text placed in HTML emails goes through `escapeHtml` (`src/lib/escape-html.ts`).
All email goes through the shared transporter in `src/lib/mailer.ts` (`mailer`,
`MAIL_FROM` with sender name, `BRAND_BN` / `BRAND_EN` for template text).
Public rate limits: `rateLimit(req, name, limit, windowSec)` from
`src/lib/rate-limit.ts` returns a 429 response or null; counters are in
MongoDB so they hold across Vercel instances; fails open if the DB is down.
Event detail page shows drafts only to signed-in admins (noindex).
The `access[]` field on Admin is not enforced anywhere (every admin has full access).
