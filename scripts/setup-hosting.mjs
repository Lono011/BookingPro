import { existsSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
const host = process.argv[2]?.toLowerCase();
if (!host || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)) {
  console.error('Usage: npm run setup:hosting -- booking.your-domain.com');
  process.exit(1);
}
const file = '.env.hosting';
if (existsSync(file)) { console.error(`${file} already exists; not overwritten.`); process.exit(1); }
writeFileSync(file, [
  `APP_URL=https://${host}`,
  `CADDY_DOMAIN=${host}`,
  'BOOKINGPRO_MODE=local',
  'BOOKINGPRO_PORTFOLIO_DEMO=1',
  'BOOKINGPRO_TRUST_PROXY=1',
  'BOOKINGPRO_DB_FILE=/app/data/bookingpro.sqlite',
  'LOCAL_ADMIN_EMAIL=admin@bookingpro.test',
  'LOCAL_ADMIN_PASSWORD=' + randomBytes(24).toString('base64url'),
  'LOCAL_SESSION_SECRET=' + randomBytes(32).toString('hex'),
  'CRON_SECRET=' + randomBytes(32).toString('hex'),
  '',
].join('\n'), { mode: 0o600, flag: 'wx' });
console.log(`Created ${file} with private credentials. Point DNS to the VPS and follow docs/DEPLOYMENT.md.`);
