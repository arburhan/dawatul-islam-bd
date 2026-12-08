# Dawatul Islam Bangladesh (DIB) — website

Bilingual (Bangla default, English) site for an Islamic dawah / new-Muslim
service organization, plus an admin panel. Deployed on Vercel.

**Talk to the user in Bangla.** Site copy is Bangla-first.

## Stack
Next.js 16.5 (App Router, Turbopack) · React 19.3 · TypeScript · Tailwind CSS v4 ·
next-intl 4 · MongoDB (mongoose + NextAuth MongoDB adapter) · NextAuth v4
(email magic link) · Lexical editor (events) · @vercel/analytics.
Package name is still `new-muslim-aid` (old name; leave it).

## Commands
- `npm run dev` / `npm run build` / `npm run lint` (lint = `eslint .`; Next 16 removed `next lint`, and `next build` no longer lints)
- Fast type check: `npx tsc --noEmit -p .`
- No test suite exists.

## Where things are (read only the doc you need)
| Topic | Doc |
|---|---|
| Routes, folders, data flow, env vars | [docs/architecture.md](docs/architecture.md) |
| Styling, colors, logo, i18n, spacing rules | [docs/ui-conventions.md](docs/ui-conventions.md) |
| Admin panel, auth, API routes, DB models | [docs/admin-and-api.md](docs/admin-and-api.md) |
| Known bugs / tech debt / dead code | [docs/known-issues.md](docs/known-issues.md) |

## Quick map
- Auth: `src/lib/auth.ts` (authOptions), `src/lib/admin-guard.ts` (`requireAdmin()` — use on every admin API route)
- Public pages: `src/app/[locale]/*` (locale = `bn` | `en`)
- Home page sections: `src/components/home/*` (order set in `src/app/[locale]/page.tsx`)
- Header / Footer: `src/components/Header.tsx`, `src/components/Footer.tsx`
- Admin: `src/app/admin/*` (NOT under `[locale]`, English UI)
- API: `src/app/api/*`; DB helpers `src/lib/db.ts`, models `src/lib/models.ts`

## Working rules
- Most components translate inline: `locale === 'bn' ? 'বাংলা' : 'English'`
  (or a local `t(en, bn)` helper). Only Header/Footer/LanguageSwitcher and a
  few home components use `src/messages/*.json`. Follow the file's existing style.
- Logo: `DIBLogo.png` shown plain — **no colored background box, no sparkle/star
  badge** (user removed them on purpose).
- Bangla headings need `leading-tight` or looser; `leading-[0.9]` clips glyphs.
- Never commit `.env.local`. Don't print secret values from it.
- Keep these docs current: if you change routes, models, env vars or conventions,
  update the matching doc in the same change.
