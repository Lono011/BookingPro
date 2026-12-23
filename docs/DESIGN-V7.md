# V7 — Organic Editorial

## Typography and license

The supplied reference was **KIWI — JUICY DISPLAY by Meg Burk Choi**. That is a separately licensed commercial display font whose first release only covered English; it is **not packaged** in BookingPro. For a Russian production site the closest practical solution is **Shantell Sans** for display headings (SIL OFL 1.1, Cyrillic support), paired with **Golos Text** for interactive UI (SIL OFL 1.1, Cyrillic support). `next/font/google` downloads the exact fonts during `next build` and serves them from the built application; there is no runtime dependency on font CDNs and no font binaries committed to Git. Requires a network connection at build time.

## Palette

| Purpose | Color |
|--|--|
| Warm background | `#FBF7F0` |
| Dark chocolate ink / CTA | `#3B2A25` |
| Terracotta highlight | `#94513F` |
| Lighter peach | `#D98061` |
| Soft sage | `#DCE5CE` |
| Card background | `#FFFAF3` |

Warm analogous browns and soft clay are balanced by slightly complementary sage. The darkest ink is used for controls and body text instead of low-contrast pastels.

## Design principles

1. Factual, not grandiose: **«Запись в студию»**, **«Выбрать время»**, **«Свободное время»**.
2. No photo assets or 3D: flat irregular shapes are made with CSS, not external media.
3. Display typography is expressive, but form fields and times use readable UI text.
4. Homepage has working quick availability selection from the existing API; services/staff show real configured data and link to preselected booking choices.
5. Differentiate sections with a consistent warm palette instead of full-width identical rules, extreme empty space, or stacked dark marketing banners.
6. Mobile uses generous touch targets and single-column flows; reduced-motion users do not receive entrance animations.

## Scope

- Updated home composition: `app/(public)/page.tsx`.
- New isolated visual layer: `app/organic.css`, imported **after** legacy `app/public.css`. Retains legacy booking-flow styles and makes rollback possible.
- Changed `components/public/QuickBooking.tsx` **only** for headings and explanatory text; fetching state and API calls are unchanged.
- Added `next/font/google` variables to `app/layout.tsx` (self-hosted at build time).
- Shared global palette in `app/globals.css` applies to CRM; no new dependencies.

## Mid-work self-critique

Initially drafted decorative `easy` bubble and generic «Время для себя начинается здесь» copy. Removed them, leaving plain information and restrained graphical accents. We deliberately avoided putting the display font in time, price and input fields: that would look childish and reduce legibility. The security boundary was kept intact: no changes in authentication, input validation, storage, permissions, API or CSP.

## Preview caveat

`docs/previews/v7-home-preview.html` is a static layout sample with fictional date/time options. It has no functional booking backend and may render fallback fonts without the Next.js build. It must not be presented as a verified screenshot of the running application. Capture up-to-date site screenshots after running the project locally.
