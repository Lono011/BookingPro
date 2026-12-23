# BookingPro — Development Report (0.4) (historical V0.4 report)

**Date:** 2026-12-23

**Status:** Functional local MVP; P0 local scenarios implemented and verified. Connected P0/P1 implementation prepared and PostgreSQL migration tested in isolation, not certified on a hosted Supabase project.

## Implemented and verified

- Russian public website for the fictional NORTH STUDIO, live catalog, staff selection, weekly availability, two-stage booking selection and contact confirmation.
- SQLite-persisted records with transactional writes and overlap prevention; service duration, buffer, lead time, horizon, working intervals and exceptions.
- Protected administrator login with generated credentials, guarded pages and API, day-first agenda, hourly day/week calendar, booking search, pagination, status changes, rescheduling, services/staff editing, customers, and settings.
- Responsive layout at 360, 390, 768, 1024 and 1440 px, custom theme and dark/light administrator mode.
- Supabase adapter, normalized PostgreSQL schemas, exclusions, RLS/restricted RPC execution and seed; isolated PostgreSQL engine smoke checks passed.
- Telegram long-polling worker for local use, webhook commands, hashed expiring link tokens, cancellation, update deduplication, notification job processing, retry and cron endpoint. Local logic/SQL checked; real Telegram getMe and getUpdates verified, local polling startup verified. Administrator chat not reachable until the user sends /start; live notification delivery remains unverified.
- Windows bootstrap, verify, benchmark and double-click launch script; CI definitions; README and setup guides; eleven real screenshots.

## V0.4 redesign

- Replaced the generated hero photo with large studio-name typography and removed the generated asset from the source. Developed an original dark editorial composition from the user's reference, with a full-width appointment strip, monochrome services/staff rows and consistent dark public forms.
- Preserved real, optional business media, live booking, API contracts, CRM and existing Telegram polling/webhook implementation. No new live Telegram calls or deployment took place. Added responsive wordmark bounds, absence of demo hero media, and selected date contrast checks to the end-to-end suite.

## V0.3 redesign

- Editorial studio website with service photograph, restrained warm-neutral palette, compact service/staff lists, horizontal appointment controls and mobile layout. The image is generated for the fictional demo and is not documentary evidence of a real business.
- Booking period filters and denser selection; calendar cells open the existing booking form with a suggested date/specialist/time. The backend still checks availability.
- Local polling and private token setup installed in the app. No token, private environment or databases are included in the archive. Verified the supplied bot username and polling API; administrator chat returned chat not found. The user must start their bot and enter rotated credentials on their own machine.

## V0.2 redesign

Original Impeccable reference guidance from pbakaus/impeccable was applied manually, with public persuasion and CRM operations treated separately; the automatic launcher was not installed. Product and design decisions are documented in PRODUCT.md and DESIGN.md. A separate review caught a tablet sidebar breakpoint and mobile confirmation ordering issue; both were fixed before final verification. The booking REST contracts, business rules and authentication are retained. Color defaults apply only to new demo/business records.

## Verification

| Command / check | Actual result |
|---|---|
| npm install | Installed; lockfile generated |
| npm run lint | Passed |
| npm audit --omit=dev | 0 reported vulnerabilities in v0.1; not rerun for v0.2–v0.4 |
| npm run typecheck | Passed |
| npm run test | 17/17 passed |
| PostgreSQL migration smoke test (disposable PGlite 0.6.4) | 16/16 passed in v0.2; SQL unchanged in v0.3–v0.4 |
| npm run build | Passed |
| npm run test:e2e | 9/9 passed in v0.4, 39.9 s |
| Screenshots | Captured from running local application; v0.4 public screenshots refreshed |
| 750 synthetic records | API, UI opening, pagination and search verified in v0.1 |

Playwright's default Chromium download was unavailable in the workspace; a Chromium executable obtained from the npm package @sparticuz/chromium was used locally. This is not a project runtime dependency. CI is configured but has not been run on GitHub.

## Security scope

The local overlap and authorization scenarios, cross-origin rejection, unauthorized cron requests, Telegram token/ownership and PostgreSQL anonymous/authenticated restrictions were tested. Credentials are excluded from Git, admin cookies are HttpOnly, and server operations use validation and persistent rate limits. No live security audit, hosted Supabase Auth/RLS end-to-end verification or production load test has occurred.

## Deployment and publication

- GitHub account Lono011 was accessible through the existing connector. BookingPro did not exist or was not accessible through the connector. Repository creation was not available via the connector, and the GitHub browser was signed out. The project is committed locally and supplied as source; no remote push has been claimed.
- Live demo: not deployed. A real Supabase project, hosting access, production environment variables and HTTPS URL are required.
- Telegram: a new token and administrator chat ID must be added privately to hosting or .env.local, and webhook registered against the real HTTPS URL.
- No real client data, supplied credentials or database files are included.

## Decisions and limitations

Local SQLite mode was chosen to make the application work independently of external accounts; PostgreSQL/Supabase is the connected mode. The local demo uses fictional records and must not be used for real customers. Custom React/CSS UI primitives, Tailwind and Lucide are used instead of copying a shadcn/Radix dashboard template. Service prices are amounts booked, not payments. The first release is single-business, with admin-only management; staff-specific login permissions, advanced audit/CSV export, backups UI, public SaaS signup and payment processing are not implemented. Calendar is grouped into hourly rows with explicit start/end times and staff filtering, not a duration-proportional or drag-and-drop calendar. The privacy notice is a starting point and needs adaptation. The browser dataset is not server-paginated yet. Live Telegram API delivery, real Supabase deployment, GitHub push, remote CI, Lighthouse audit and Windows laptop performance remain unverified.

## Setup

```bash
npm ci
npm run setup:local
npm run dev
```

Visit http://localhost:3000 and /admin/login; unique generated admin credentials are in .env.local. Alternatively run Start-BookingPro.bat. See .env.example for variable names, DEPLOYMENT.md for connected deployment, TELEGRAM_SETUP.md for webhook and scheduler, DATABASE_TESTS.md for the SQL test and PERFORMANCE.md for actual cloud-workspace measurements.
