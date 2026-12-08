# UI conventions

## Styling setup
- Tailwind **v4** via `@import "tailwindcss"` in `src/app/globals.css`.
  `tailwind.config.ts` is v3-style and is **not loaded** (no `@config` line), so
  classes like `bg-islamic-primary`, `from-islamic-accent`, `font-bengali` from
  that config don't generate utilities. Reliable ways to use brand colors:
  - inline style with CSS vars: `style={{ background: 'var(--color-islamic-primary)' }}`
  - plain Tailwind colors (`green-700`, `emerald-*`, `blue-*`) — most components do this.
- Custom component classes in `globals.css` (`@layer components`):
  `container-custom` (page width + padding, used everywhere), `section-padding`,
  `btn-primary/secondary/accent`, `card`, `card-islamic`, `form-input/textarea/select`,
  `stats-card`, `nav-link`, `footer-link`, `spinner`, etc.

## Brand colors (CSS vars in globals.css `:root`)
| var | hex | use |
|---|---|---|
| `--color-islamic-primary` | #1B4332 | deep green |
| `--color-islamic-secondary` | #2D5A40 | medium green |
| `--color-islamic-accent` | #FFD700 | gold |
| `--color-islamic-light` | #52B788 | light green |
| `--color-islamic-dark` | #081C15 | near-black green |
Header top bar uses blue→cyan gradient; donate CTAs use red.

## Logo
`<Image src={DIBLogo} className="w-full h-full object-contain" />` inside a
fixed-size box (`w-12 h-12` header, `w-14 h-14` footer, `w-24 h-24` hero card).
No gradient/green background, no `SparklesIcon` badge — user asked to remove them.

## Typography & Bangla
- Fonts: Noto Sans Bengali (bn) / Inter (en), applied via `font-bengali` /
  `font-english` classes from the locale layout.
- Bangla has tall ascenders/descenders: use `leading-tight`/`leading-snug` or
  looser on headings; never `leading-[0.9]` or `leading-none`.
- Numbers in Bangla copy use Bangla digits (১০,০০০+).

## Spacing guidelines (user cares about this)
- Sections: `py-12 lg:py-16`; avoid `min-h-screen` on content sections.
- Grid gaps: `gap-4`–`gap-8`; avoid `gap-20`, `space-y-10`+.
- Cards: `p-6 lg:p-8`.
- Grids must match item count (e.g. 4 stats → `grid-cols-2 sm:grid-cols-4`).

## i18n patterns
1. Inline (most common): `locale === 'bn' ? '…' : '…'` with `useLocale()`
   (client) or `params.locale` (server).
2. Local helper: `const t = (en, bn) => locale === 'bn' ? bn : en;` (Hero).
3. next-intl messages: `useTranslations('navigation')` — Header, Footer,
   LanguageSwitcher, StatsSection. Add keys to **both** `bn.json` and `en.json`.
Home section components take a `locale` prop typed `"bn" | "en"`.

## Icons
`@heroicons/react` (24/outline, 24/solid) mostly; `react-icons` and
`lucide-react` also installed.

## Admin dialogs — no window.confirm / prompt / alert
The user rejected native browser dialogs in the dashboard. Use
`src/app/admin/components/ui/Modal.tsx` for any dialog, and the
`useConfirm()` hook (`ui/useConfirm.tsx`) for yes/no and text-input questions:
`const { confirm, ask, dialog } = useConfirm();` →
`if (!(await confirm({ title, message, confirmLabel, tone: 'danger' }))) return;`
/ `const text = await ask({ title, label, required: true })` (null = cancelled),
and render `{dialog}` once in the component. Validation messages → `toast`.
Modals stack (a confirm over a detail modal); Esc closes only the top one.

