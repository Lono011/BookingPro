# V6 · Public-site redesign

## Why

The previous contact block was a narrow three-column strip (`210px 1fr auto`) with a small heading and isolated CTA. The services and staff sections used the same restricted rows and separators, producing an overly rigid appearance and little hierarchy. There was no meaningful motion.

## New composition

1. **Hero:** large responsive wordmark with structured top and bottom metadata, a softly outlined graphic, high-contrast primary booking CTA.
2. **Transition:** full-bleed animated ticker, replacing an abrupt hairline section break.
3. **Appointment:** spacious warm-paper section, service/day/time selectors and a clearly separated booking action.
4. **Services:** oversized left-side title, readable full-width interactive price rows on the right.
5. **Team:** responsive content cards with meaningful hover feedback, maintaining links to the preselected specialist.
6. **Contacts:** full-bleed lime scene with oversized closing heading, actual dynamic contact data and large booking CTA.

## Motion and accessibility

- One-time reveal as sections enter the viewport via `IntersectionObserver`; rendered content is visible without JS.
- CSS-only ticker and status indicator; hover uses opacity/transform to avoid costly effects.
- All motion is disabled when the OS/browser requests reduced motion.
- Visible keyboard focus, semantic headings, descriptive links, 44px touch targets.

## Scope

Changed `app/(public)/page.tsx`, `components/public/QuickBooking.tsx`, `components/public/PublicMotion.tsx`, `app/public.css`. No changes to authentication, booking API, CRM or database schema.

## Visual QA

A static browser rendering using the exact project CSS and representative demo content was checked at 390px, 768px and 1440px widths. The preview PNGs in `docs/previews/` are **static layout approximations**, not screenshots from a running Next.js server.

**Not yet verified in this environment:** full Next.js build and real end-to-end browser tests. `npm ci` requires npm registry access, which is not available in this runtime. Run `npm ci`, `npm run verify`, `npm run test:e2e` and `npm run test:hosted-demo` on a machine with Node.js 24+ and internet connectivity before deployment. The V5 release audit concerns the earlier V5 release, not this change.
