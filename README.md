# BookingPro

A full-stack appointment booking system for small businesses. Customers book a visit from a public website; staff manage schedules, services, bookings and clients in a protected CRM.

**Next.js 16 · React 19 · TypeScript · SQLite · Supabase/PostgreSQL · Telegram**

[Русская документация](README.ru.md) · [Deployment](docs/DEPLOYMENT.md) · [Release audit (V5)](docs/RELEASE_AUDIT.md)

![Public booking interface](docs/screenshots/booking.png)

**Version 0.8 — Organic Minimal:** simplified public homepage with warm editorial colors, expressive Cyrillic Shantell Sans, readable Golos Text, working booking widget and a compact contacts section. No services/team/marketing sections on the homepage. [Design notes](docs/DESIGN-V8.md). Fonts are self-hosted at build time; internet access is required during build.

## What it does

- Two-step online booking with real availability, service duration, staff working hours, breaks and time-zone handling.
- Protected admin CRM with daily agenda, interactive calendar, booking management, customer history, service and staff configuration, and light/dark themes.
- Transactional booking engine with overlap prevention; local SQLite demo and optional Supabase/PostgreSQL integration.
- Optional Telegram linking, cancellation and reminders; local polling or production webhooks.
- Responsive UI, typed validation, abuse limits, revocable local sessions, security headers and deployment-mode checks.

## Admin workspace

![BookingPro workday](docs/screenshots/dashboard.png)

[V8 static HTML layout (not a running-app screenshot)](docs/previews/v8-home-preview.html) · [Calendar](docs/screenshots/calendar.png) · [Booking history](docs/screenshots/records.png) · [Dark CRM](docs/screenshots/dashboard-dark.png) · [Mobile booking](docs/screenshots/mobile-booking.png) · [Mobile CRM](docs/screenshots/mobile-crm.png)

Existing screenshot assets show previous versions of a fictional demo. The V8 HTML preview is illustrative and static; verify the live app separately.

**Windows GitHub publishing:** double-click `Publish-BookingPro.cmd` after installing Git and GitHub CLI. This creates a separate public repository for the project; see [GitHub publishing](docs/GITHUB.md).

## Quick start

Node.js **24+**, npm and Git. No external accounts are required for local development.

```bash
npm ci
npm run setup:local
npm run local
```

Open [localhost:3000](http://localhost:3000). For `/admin/login`, use the generated credentials in your private `.env.local`. On Windows you can also double-click `Start-BookingPro.bat`. SQLite data is stored in the ignored `data/` directory.

## Verification

```bash
npm run verify
npx playwright install chromium
npm run test:e2e
npm run test:hosted-demo
npm audit --omit=dev
```

CI runs lint, type checking, unit tests, production build, dependency audit and browser tests. See [V7 verification notes](docs/VERIFICATION-V7.md) for what has and has not been verified; GitHub CI status must be checked after publication.

## Deployment

For a public portfolio demo, a Docker Compose + Caddy recipe provides HTTPS, private Node networking and persistent demo storage. Generate the private hosting environment using `npm run setup:hosting -- booking.your-domain.com` and follow [deployment instructions](docs/DEPLOYMENT.md). A separate connected Supabase mode is provided for managed hosting and eventual client use. GitHub Pages alone is not a supported backend host.

## How it works

```mermaid
flowchart LR
  P[Public site] --> API[Next.js server API]
  A[Admin CRM] --> API
  API --> E[Booking and access rules]
  E --> D[(SQLite or Supabase/PostgreSQL)]
  E --> T[Telegram worker / webhook]
```

[Architecture](docs/ARCHITECTURE.md) · [Security](docs/SECURITY.md) · [Telegram setup](docs/TELEGRAM_SETUP.md) · [Customization](docs/CUSTOMIZATION.md) · [GitHub checklist](docs/GITHUB.md)

## Scope and limitations

Single-business booking software, not a public multi-tenant SaaS. Payment processing is out of scope. Public portfolio test mode accepts fictional contacts only; admin access should remain private. Connected authentication, production hosting and live notification delivery require real infrastructure testing before client use. See Security for remaining operational/privacy requirements.

MIT license. Demo branding and names are fictional.
