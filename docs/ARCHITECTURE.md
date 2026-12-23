# Architecture

Next.js App Router serves the public business site and authenticated operations dashboard. Route handlers validate JSON with Zod, enforce authorization and invoke the shared data/booking layer. Public responses expose catalog, calculated slots and the requester's own confirmation, never a customer directory.

The booking engine calculates candidate slots against business-local periods, active services, staff assignments, time off, and overlapping occupied intervals including buffers. SQLite transactions persist the local demo. The connected adapter targets Supabase PostgreSQL; exclusion constraints are the final concurrent-write protection.

Admin authentication uses a random, revocable, expiring HttpOnly cookie locally; connected mode uses Supabase SSR, verified Auth user and a corresponding admin profile. Service role credentials stay server-only. Telegram updates and notification jobs use persistent data helpers. External delivery is not exactly-once: a retry after an ambiguous network error can duplicate a message.

Routes: /, /services, /team, /booking, /booking/success, /privacy, /admin, /admin/login, /admin/bookings, /admin/calendar, /admin/services, /admin/staff, /admin/customers, /admin/settings; APIs under /api/public, /api/admin, /api/telegram, /api/cron and /api/health.
