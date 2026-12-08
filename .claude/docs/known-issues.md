# Known issues & tech debt (found 2026-12-08, not yet fixed)

Remove an item when it is fixed.

## Security
- `donation`, `volunteer`, `admin/invite-status` are public with no rate limiting.

## Config
- Email templates (magic link, register, approve) still say "Muslim Aid";
  each route creates its own nodemailer transporter (duplicated config).
- Event cover/inline images are stored as base64 in MongoDB (up to 2 MB each);
  `/api/events` list returns full content + images, so pages get heavy.
- Unused env vars in `.env.local`: `GOOGLE_*`, `UPLOADTHING_*`.
- `apple-touch-icon` points at `/images/DIBLogo.png` (no dedicated 180×180 icon).
- `tailwind.config.ts` is ignored by Tailwind v4 (see ui-conventions.md).
- Root metadata title is still "New Muslim Support - Bangladesh"; locale layout
  overrides it. `verification.google` is a placeholder string.

## Lint
- `npm run lint` reports 30 errors (all pre-existing code, none block the
  build): `no-explicit-any` (15), new React Compiler rules
  `react-hooks/set-state-in-effect` (7) and `react-hooks/immutability` (3),
  `no-require-imports` (5, in `ToolbarPlugin.tsx` and `tailwind.config.ts`).

## Events
- `/[locale]/events/[slug]` doesn't check `published`, so a draft is public to
  anyone who knows its URL (the API hides drafts; the page doesn't).
- `@tailwindcss/typography` is installed but not loaded (no `@plugin` in
  globals.css), so `prose` classes do nothing.

## Broken / odd links
- Footer and CallToAction link to `/under-development`.

## Dead code
- `NavigationCards`, `LatestUpdates`, `CallToAction` components are unused.
- `page-source.html` at repo root (saved page dump).
- Duplicate logo files in `public/images/` and `src/lib/images/`.

## Content
- README says "১০,০০+" (typo) and phone numbers differ from site
  (01818642166 on site vs ০১৮৭০-০৬০৬০৬ / ০১৮৭০-০৭০৭০৭ in README).
