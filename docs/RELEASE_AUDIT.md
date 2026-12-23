# BookingPro 0.5 — release audit

Audit date: 23 December 2026. Input: BookingPro v4 archive. Output: portfolio release 0.5; original archive preserved.

## Findings and remediations

| Priority | Finding in v4 | Release change |
| --- | --- | --- |
| High | Incomplete Supabase environment could silently switch to SQLite; hosted runtime could use the wrong database | Explicit local/Supabase mode, startup preflight, HTTPS and business ID checks, database-aware health endpoint, fail-closed configuration |
| High | IP quota relied on an arbitrary incoming forwarding chain; forwarded hosts influenced origin checking | Canonical APP_URL origin, safe default shared limit, trusted overwriting proxy opt-in, per-account/per-phone and global quotas |
| High | Stateless local admin cookie remained valid after logout until expiry | Random 256-bit session token, hashed server-side storage, expiry and immediate revocation, secure cookie flags on HTTPS |
| Medium | Public booking creation responded with full booking/customer details and link token | Minimal confirmation DTO; only necessary visit details and optional Telegram URL |
| Medium | Publicly deployed demo could collect personal data and send notifications | Explicit portfolio mode uses only designated fictional phone numbers, sanitizes name/note, disables Telegram, and displays a dedicated demo privacy notice |
| Medium | No Content Security Policy on application pages | Per-request nonce-based script policy with frame/base/object restrictions, referrer protection and HSTS |
| Medium | Rate limiter read the entire local booking table on every rate check | Local metadata-only rate limit transactions |
| Medium | Missing checked-in reproducible deployment recipe and dependency auditing in CI | Dockerfile, Compose, TLS Caddy, private environment generator, persistent volume, health check, audit and Dependabot |
| UX | Mobile booking repeated the full summary after the compact action bar; narrow targets and weak mobile menu semantics | Removed redundant summary in first mobile stage, enlarged tap targets, Escape/ARIA menu support, 320px layout adjustments |
| UX | Quick booking initially showed today, even when it had no available time; count implied all options visible | Search forward up to 7 days within horizon, show visible/total option count, preserve manual date selection |
| UX | Generic error pages and missing release screenshots | Added branded error/404 UI, refreshed real screenshots from running application, improved README navigation |

## Verified in this environment

- Fresh dependency installation with `npm ci`: passed (Node 24.24.0).
- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm run test`: 20 tests passed, including three new configuration/origin/proxy regression tests.
- `npm run build`: passed (Next.js 16.5.3 production compilation, dynamic rendering for CSP).
- `npm run test:e2e`: 10 tests passed on Chromium from a local production server. Cases include double booking, cancellation, public wizard, admin service/staff CRUD, calendar, customer history, responsive widths of 320/360/390/768/1024/1440, time filters and contrast, forwarded-host rejection, nonce issuance and local-session revocation.
- `npm run test:hosted-demo`: passed using a simulated HTTPS canonical origin and isolated SQLite database. Verified rejection of non-demo phone, stored sanitized contact, minimal receipt, Secure/HttpOnly cookie and protected admin API. This is not a real HTTPS connection test.
- `npm audit --omit=dev` and `npm audit`: zero known reported vulnerabilities at audit time (not a guarantee against unknown vulnerabilities).
- Real browser screenshots: desktop public homepage/booking/contact form, light and dark CRM, calendar, records, login, mobile site/booking/CRM. Regenerated using an isolated fictional SQLite dataset.

## Known limitations and release gates

- Not deployed or pushed to GitHub during this review. Docker Engine/Caddy and real certificates were not run here. Verify the supplied deployment recipe on a VPS and check persistence/backup after restart. Managed hosts require a connected Supabase project; no real connected Auth or PostgreSQL integration test was run in this review.
- Real Telegram token/webhook/notification delivery was not tested. No external credentials were provided. Avoid committing secrets or deploying the demo with real customer data.
- Password and contact quotas help abuse resistance but do not prevent all distributed attacks, denial of service or fraudulent bookings. Real use requires contact confirmation, server-verified bot protection and monitoring. This is a scoped code and functional review, not a penetration-test certification.
- Large datasets still warrant date-bounded availability reads, pagination and load testing. The included SQL migration remains an optional connected backend with existing tests; verify this with a dedicated database before onboarding clients.
- Local admin sessions issued by v4 expire immediately on upgrade by design; sign in again using your existing private credentials. Earlier SQLite data can be retained; the new table is created automatically. For a public portfolio, start a separate fictional database rather than reusing a private dataset.
- The original monochrome public brand and CRM theme were preserved deliberately. No redesign or external photography was added. Review the refreshed screenshots before selecting the final portfolio presentation.

## Publish checklist

1. Extract the new archive, run the verification commands in README.
2. Review staged files: no private `.env`, databases, compiled files or `node_modules`.
3. Follow `docs/GITHUB.md`; check remote CI and pin the repository.
4. Follow `docs/DEPLOYMENT.md` to host the demo. Only publish the live URL after smoke tests pass. Do not share admin credentials publicly.
