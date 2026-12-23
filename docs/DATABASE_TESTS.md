# Database verification

## Local unit and integration checks

`npm test` includes the SQLite transaction/storage tests and the pure booking engine tests. The SQLite tests run in an isolated in-memory database; a parallel `Promise.allSettled` booking attempt verifies only one operation succeeds and cancellation releases the slot. The database trigger is also a backstop against overlapping occupied time ranges.

## Optional PostgreSQL smoke test

`tests/integration/postgres-smoke.mjs` runs the **actual committed PostgreSQL migration and seed** against a disposable PGlite PostgreSQL engine with `btree_gist`. It does not need Supabase credentials or write to a real database. PGlite is an optional dependency and is not included in the application package lock. Run from the repository root:

```bash
# Linux / macOS; install into a disposable directory.
npm install --prefix /tmp/bookingpro-pg @electric-sql/pglite@0.6.4
PGLITE_DIR=/tmp/bookingpro-pg node tests/integration/postgres-smoke.mjs
```

```powershell
# Windows PowerShell; install into a disposable directory.
$pgCheck = Join-Path $env:TEMP 'bookingpro-pg'
npm install --prefix $pgCheck @electric-sql/pglite@0.6.4
$env:PGLITE_DIR = $pgCheck
node tests/integration/postgres-smoke.mjs
Remove-Item Env:PGLITE_DIR
```

The checks cover the schema, seed, catalog-only reads, anonymous/authenticated permissions, RPC and database exclusion overlap checks, Telegram token binding and authorization, replay deduplication, notification job claiming, database rate limiting, schedule conflicts and cancellation.

## Verified results

Development sandbox, Linux, Node.js 24.24.0, PGlite 0.6.4: **16/16 PostgreSQL smoke checks passed**, and **17/17 Vitest tests passed**. These measurements do not represent testing on the user’s Windows laptop or a hosted Supabase project.

## Scope and limitations

- PGlite is a genuine PostgreSQL engine compiled to WebAssembly, with minimal mock Supabase auth roles. It is not a deployed Supabase instance and does not verify the live PostgREST gateway, Supabase Auth issuance, project configuration or network behavior.
- The migration serializes mutating RPCs using a per-business advisory transaction lock and independently enforces overlap restrictions via a GiST exclusion constraint. The smoke check verifies logical outcomes sequentially and direct exclusion, not concurrent connections to a hosted PostgreSQL service.
- The scheduler claims persisted jobs once while processing, retries failures up to four attempts and recovers stale claims after ten minutes. Telegram delivery itself is at-least-once under ambiguous network failures; an already in-flight message cannot be unsent.
- Anonymous and authenticated users cannot read private tables or invoke server-only RPCs; the server must check the administrator profile for the configured business before using its service-role key. Do not use any actual customer database for tests.
- Before commercial deployment, run the migration on a fresh isolated Supabase project, verify the complete authentication + booking flow, network notification delivery, RLS policy boundaries, and concurrent requests from separate database connections.
