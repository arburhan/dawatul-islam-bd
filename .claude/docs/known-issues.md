# Known issues & tech debt (found 2026-12-08, not yet fixed)

Remove an item when it is fixed.

## Security (highest priority)
- **`approve-admin` has no auth: anyone can POST their email and become admin.**
- Admin API routes `list-admins`, `list-volunteers`, `list-donators`,
  `add-note`, `log-call`, `seed-db`, `debug-store` have **no session/role
  check** — anyone can read donor/volunteer personal data or seed an admin.
  Fix: share `authOptions` (export from the nextauth route or move to
  `src/lib/auth.ts`) and check `getServerSession(authOptions)` + role `admin`.
- `events` routes call `getServerSession()` **without authOptions**, so role
  isn't available; any signed-in user (incl. `requested`) may pass.
- `manual-approve` falls back to `'dev-secret-change-in-production'` if
  `ADMIN_MANUAL_SECRET` is unset.

## Config
- `src/proxy.ts` holds the next-intl middleware, but `proxy.ts` is a Next 16
  convention; on Next 15.3 the file must be `src/middleware.ts`, so the
  middleware currently does **not run** (locale routes still work because
  every link includes `/${locale}`).
- `tailwind.config.ts` is ignored by Tailwind v4 (see ui-conventions.md).
- Root metadata title is still "New Muslim Support - Bangladesh"; locale layout
  overrides it. `verification.google` is a placeholder string.
- Magic-link email template says "Muslim Aid" branding, not DIB.

## Broken / odd links
- Header "আরও দেখুন" dropdown links to `/admin/contact` (doesn't exist; public
  page is `/${locale}/contact`).
- Footer and CallToAction link to `/under-development`.

## Dead code
- `src/lib/google-sheets.ts`, `NavigationCards`, `LatestUpdates`,
  `CallToAction`; deps `@sanity/*`, `next-sanity`, `@portabletext/react`,
  `google-spreadsheet`, `googleapis` are unused.
- `page-source.html` at repo root (saved page dump).
- Duplicate logo files in `public/images/` and `src/lib/images/`.

## Content
- README says "১০,০০+" (typo) and phone numbers differ from site
  (01818642166 on site vs ০১৮৭০-০৬০৬০৬ / ০১৮৭০-০৭০৭০৭ in README).
