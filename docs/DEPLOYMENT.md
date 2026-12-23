# Deployment · BookingPro 0.5

## Choose the environment

| Mode | Purpose | Storage | Public demo contacts |
| --- | --- | --- | --- |
| Local development | Laptop, private testing | SQLite | Test or private development values |
| Hosted portfolio | Public demo, no real clients | SQLite on a persistent single-host volume (or dedicated Supabase) | Only fake phone numbers; name and note sanitized server-side |
| Client deployment | Real business, after integration/security validation | Dedicated Supabase/PostgreSQL | Real contacts; requires additional operational and privacy controls |

Never publish a local database, `.env*`, passwords, keys, or a real client dataset. The project is a single-business application; it is not a multi-tenant SaaS.

## 1. Local (Windows/Linux/macOS)

Install Node.js 24 and Git. From the project root:

```bash
npm ci
npm run setup:local
npm run local
```

Open `http://localhost:3000`; use `/admin/login` with the generated email/password in `.env.local`. To run the production build locally, stop the dev server and run:

```bash
npm run build
npm start -- --hostname 127.0.0.1
```

Existing configurations using `NEXT_PUBLIC_APP_URL` still work; `APP_URL` takes precedence. The dev server binds to loopback by default.

## 2. Public portfolio on a VPS (recommended for the SQLite demo)

Prerequisites: a Linux VPS with Docker Engine and Compose, a domain/subdomain pointing to the VPS, ports 80/443 accessible, and enough disk/memory to build Next.js. For a small VPS, build elsewhere or add suitable swap; never store the database on an ephemeral serverless filesystem.

1. Clone your private/public source repository onto the VPS. Install Node 24 there or generate the configuration on your trusted PC:

   ```bash
   npm run setup:hosting -- booking.your-domain.com
   ```

   Replace the example hostname with your actual DNS name. This generates `.env.hosting` with private random admin credentials and the explicit hosted demo mode. Transfer it securely to the project root; do not commit it. The generator never overwrites an existing file.

2. Start the stack:

   ```bash
   docker compose --env-file .env.hosting up -d --build
   docker compose --env-file .env.hosting ps
   docker compose --env-file .env.hosting logs --tail=80
   ```

   Caddy handles certificates and forwards traffic over the private container network. Only Caddy exposes ports; Node listens on port 3000 inside the network. Caddy overwrites `X-Real-IP`, which is why the Compose profile explicitly enables trusted proxy mode. The `bookingpro_data` volume persists the SQLite dataset across restarts. Never use `docker compose down -v` unless you intend to delete data.

3. Open `https://YOUR-DOMAIN`, verify that the demo banner appears, select a future visit, use the prefilled test contact and complete a booking. Check `/api/health`, `/admin/login`, and that `/api/admin/data` is denied without authentication. Use a private admin password and never add it to the README.

4. Keep a backup of the SQLite file using SQLite's online backup API (or stop the app before copying the volume). Test recovery and update dependencies/images regularly. Reset demo data periodically and keep the demo separate from client environments. When updating, run `git pull --ff-only` then `docker compose --env-file .env.hosting up -d --build`.

The Docker/Caddy configuration is supplied as a deployment recipe. It was not executed on a real VPS in this release audit. Before announcing a live URL, validate its DNS, TLS, reverse proxy, persistence after restart, and all smoke checks on the target host.

## 3. Supabase / managed Next.js hosting

Use a dedicated Supabase project for each business. Complete these steps before connecting:

- Apply the SQL migrations in `supabase/migrations` in order. Run `supabase/seed.sql` for a fictional demo **only**.
- Create an Auth user, disable public signups, and insert a `profiles` record linking the user's UUID to the business UUID and role `admin`.
- Set the following variables in the host's runtime/build settings:

  ```dotenv
  APP_URL=https://YOUR-DOMAIN
  BOOKINGPRO_MODE=supabase
  BOOKINGPRO_PORTFOLIO_DEMO=1
  BOOKINGPRO_TRUST_PROXY=0
  NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
  SUPABASE_SECRET_KEY=YOUR_SERVER_ONLY_SECRET
  BUSINESS_ID=YOUR_BUSINESS_UUID
  ```

  Replace all placeholders. `APP_URL` must be the exact canonical origin, with no path. `BOOKINGPRO_PORTFOLIO_DEMO=1` is for the public portfolio only. For a real client, set `0` only after all security and operational checks. For other hosts, do not set `BOOKINGPRO_TRUST_PROXY=1` unless a trusted proxy overwrites `X-Real-IP` and direct public access to Node is blocked. With `0`, rate limits are shared conservative quotas.

- On a Node host use install command `npm ci`, build `npm run build`, start `npm start -- --hostname 0.0.0.0`; on a managed Next.js provider use its Next.js framework preset and Node 24. Ensure the provider supports Next.js 16 and Node 24 before deployment. `GET /api/health` checks data access.
- On serverless platforms use Supabase mode, never SQLite. Execute the connected PostgreSQL integration checks, real Supabase Auth and role-isolation tests; local tests alone do not validate the connected environment.
- For Telegram, provision fresh credentials, set an HTTPS webhook and run an external scheduled worker. It is intentionally disabled in portfolio mode. GitHub Actions notifications are best-effort and disabled by default; use a reliable scheduler for client work.
- Before real customer traffic, complete rate-limit tuning, bot protection/contact verification, retention/deletion, monitoring, backup/restore and applicable privacy review. See [Security](SECURITY.md).

Official deployment reference: [Next.js self-hosting](https://nextjs.org/docs/app/guides/self-hosting).

## 4. GitHub publishing

See [GITHUB.md](GITHUB.md). GitHub Pages alone cannot serve this Node.js/Supabase backend. Add a real live URL to the repository About section only after deployment and smoke tests pass.
