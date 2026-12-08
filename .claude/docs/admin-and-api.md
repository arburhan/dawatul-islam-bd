# Admin panel, auth, API, DB

## Auth (`src/app/api/auth/[...nextauth]/route.ts`)
- NextAuth v4, **EmailProvider** (magic link via nodemailer/Gmail SMTP),
  MongoDBAdapter, JWT sessions (30 days).
- `signIn` callback: allowed only if an `Admin` doc with that email has role
  `admin` or `requested`. `jwt` callback copies role into token; `session`
  exposes `session.user.role`.
- Pages: signIn `/admin/login`, verifyRequest `/admin/verify-email`.
- Dashboard (`admin/dashboard/page.tsx`, client) redirects: unauthenticated →
  `/admin/login`; role `requested` → `/admin/pending`.
- Admin flow: `/admin/register` → POST `/api/admin/request-admin` (creates
  `requested` admin) → existing admin approves in dashboard → login by email link.

## Dashboard sections (`AdminSidebar` keys → component)
`requested` → RequestedAdmin · `other` → OtherAdmin · `events` → EventsManager
(+ EventForm with LexicalEditor) · `volunteers` → VolunteersTable ·
`monthly` / `yearly` → DonatorsTable(period).

## API routes (`src/app/api/`)
| Route | Method | Purpose | Auth check |
|---|---|---|---|
| `donation` | POST | public donation form → Donator | none (public) |
| `volunteer` | POST | public volunteer form → Volunteer | none (public) |
| `events` | GET | list (`published`, `page`, `limit`); unpublished needs session | partial |
| `events` | POST | create event | `getServerSession()` |
| `events/[id]` | GET/PUT/DELETE | single event | session on PUT/DELETE |
| `admin/list-admins` | GET | | **none** |
| `admin/approve-admin` | POST | set role admin + email | **none** |
| `admin/request-admin` | POST | create requested admin | public by design |
| `admin/manual-approve` | POST | approve with `ADMIN_MANUAL_SECRET` | secret |
| `admin/list-volunteers` | GET | | **none** |
| `admin/list-donators?period=monthly\|yearly` | GET | | **none** |
| `admin/add-note` | POST | Note on volunteer/donator | **none** |
| `admin/log-call` | POST | Call log + toggle `contacted` | **none** |
| `admin/seed-db` | POST | creates `admin@dibd.com` master admin | **none** |
| `admin/debug-store` | GET | debug dump | **none** |

## Models (`src/lib/models.ts`, mongoose)
- **Admin**: name, email (unique), role (`requested`|`admin`), access[], requestedAt
- **Volunteer**: name, email, phone, contacted, age, location, profession,
  skills, availability, experience, references, message, submittedAt
- **Donator**: name, address, mobile, contacted, donationType (contains
  "monthly"/"yearly"), amount, comment, submittedAt
- **Note**: kind (`volunteer`|`donator`|`admin`), refId, note, author, createdAt
- **Call**: kind, refId, phone, by, at
- **Event**: title, slug (unique), content (Lexical JSON), excerpt, eventDate,
  location, image, published, createdBy, createdAt, updatedAt

DB helpers in `src/lib/db.ts`: addAdminRequest, listAdmins, approveAdmin,
appendNote, logCall, submitVolunteerForm, appendDonationToSheet (writes Mongo),
listVolunteers, listDonators. Event CRUD is inline in the events routes.
