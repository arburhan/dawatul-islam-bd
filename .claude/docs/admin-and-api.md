# Admin panel, auth, API, DB

## Admin guard (use this for every admin-only route)
`src/lib/admin-guard.ts`:
- `requireAdmin()` → `{ email }` or `{ error }` (401 not signed in / 403 not admin).
  Usage: `const guard = await requireAdmin(); if (guard.error) return guard.error;`
- `getAdminEmail()` → email or null (for routes that are public but show more to admins).
Role is checked **in the DB** each request, not from the JWT.
`authOptions` lives in `src/lib/auth.ts` (route file only re-exports the handler;
Next route files may not export other values).

## Auth (`src/lib/auth.ts`, handler in `src/app/api/auth/[...nextauth]/route.ts`)
- NextAuth v4, **EmailProvider** (magic link via nodemailer/Gmail SMTP),
  MongoDBAdapter, JWT sessions (30 days).
- `signIn` callback: allowed only if an `Admin` doc with that email has role
  `admin` or `requested`. `jwt` callback re-reads the role from the DB on every
  call (`getAdminRole`), so approvals/removals apply without re-login;
  `session` exposes `session.user.role`. Dashboard signs out any role other
  than `admin`/`requested`.
- Pages: signIn `/admin/login`, verifyRequest `/admin/verify-email`.
- Dashboard (`admin/dashboard/page.tsx`, client) redirects: unauthenticated →
  `/admin/login`; role `requested` → `/admin/pending`.
- Admin flow (**invite-only**): an admin creates a one-time link in Dashboard →
  Invite Links (`/admin/register?invite=<token>`, valid 7 days) → the new person
  fills `/admin/register` → POST `/api/admin/request-admin` atomically marks the
  invite used and creates a `requested` admin (`invitedBy` = link creator) →
  an existing admin approves under Requested Admin → login by email link.
  Without a usable invite, request-admin returns 403 `INVALID_INVITE`.
  Invite helpers: `src/lib/admin-invite.ts` (DB stores only a SHA-256 hash of
  the token, so a link can be copied only right after it's created).

## Dashboard sections (`AdminSidebar` keys → component)
`requested` → RequestedAdmin (Approve / Reject) · `other` → OtherAdmin (DB list, Remove) · `invites` → AdminInvites · `events` → EventsManager
(+ EventForm with LexicalEditor) · `volunteers` → VolunteersTable ·
`monthly` / `yearly` → DonatorsTable(period).

## API routes (`src/app/api/`)
| Route | Method | Purpose | Auth check |
|---|---|---|---|
| `donation` | POST | public donation form → Donator | none (public) |
| `volunteer` | POST | public volunteer form → Volunteer | none (public) |
| `events` | GET | list (`published`, `page`, `limit`); drafts only for admin + `published=false` | getAdminEmail |
| `events` | POST | create event (`createdBy` = admin email) | requireAdmin |
| `events/[id]` | GET/PUT/DELETE | single event; drafts hidden from non-admins | GET getAdminEmail, PUT/DELETE requireAdmin |
| `admin/list-admins` | GET | | requireAdmin |
| `admin/approve-admin` | POST | approve an existing `requested` account (no upsert) + email | requireAdmin |
| `admin/remove-admin` | POST | delete an admin or pending request (`{ email }`); not yourself, not the last admin | requireAdmin |
| `admin/request-admin` | POST | create requested admin; needs `invite` token, consumes it | valid invite |
| `admin/invites` | GET/POST/DELETE | list / create one-time link (returns raw token once) / revoke `?id=` | requireAdmin |
| `admin/invite-status?token=` | GET | `{ valid }` for the register page | public |
| `admin/manual-approve` | POST | approve an existing registration with `ADMIN_MANUAL_SECRET` (disabled if unset/<16 chars; timing-safe compare) | secret |
| `admin/list-volunteers` | GET | | requireAdmin |
| `admin/list-donators?period=monthly\|yearly` | GET | | requireAdmin |
| `admin/add-note` | POST | Note (author = admin email, set server-side) | requireAdmin |
| `admin/log-call` | POST | Call log + toggle `contacted` (by = admin email) | requireAdmin |
| `admin/seed-db` | POST | creates `admin@dibd.com` master admin | only when Admin collection is empty |

## Models (`src/lib/models.ts`, mongoose)
- **Admin**: name, email (unique), role (`requested`|`admin`), access[], requestedAt, invitedBy
- **AdminInvite**: tokenHash (unique), note, createdBy, createdAt, expiresAt,
  usedAt, usedByEmail, revokedAt
- **Volunteer**: name, email, phone, contacted, age, location, profession,
  skills, availability, experience, references, message, submittedAt
- **Donator**: name, address, mobile, contacted, donationType (contains
  "monthly"/"yearly"), amount, comment, submittedAt
- **Note**: kind (`volunteer`|`donator`|`admin`), refId, note, author, createdAt
- **Call**: kind, refId, phone, by, at
- **Event**: title, slug (unique, ASCII), oldSlugs (previous slugs), content
  (Lexical JSON), excerpt, eventDate, location, image, published, createdBy,
  createdAt, updatedAt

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
The `access[]` field on Admin is not enforced anywhere (every admin has full access).
