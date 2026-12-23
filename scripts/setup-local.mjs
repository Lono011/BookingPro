import { existsSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
if (existsSync(".env.local")) {
  console.log("Existing .env.local preserved. Review it manually.");
  process.exit(0);
}
const password = randomBytes(15).toString("base64url");
writeFileSync(
  ".env.local",
  [
    "APP_URL=http://localhost:3000",
    "BOOKINGPRO_MODE=local",
    "LOCAL_ADMIN_EMAIL=admin@bookingpro.test",
    "LOCAL_ADMIN_PASSWORD=" + password,
    "LOCAL_SESSION_SECRET=" + randomBytes(32).toString("hex"),
    "TELEGRAM_WEBHOOK_SECRET=" + randomBytes(32).toString("hex"),
    "CRON_SECRET=" + randomBytes(32).toString("hex"),
    "",
  ].join("\n"),
  { mode: 0o600 },
);
console.log(
  "Created .env.local. Keep it private. Login: admin@bookingpro.test; password is LOCAL_ADMIN_PASSWORD in .env.local.",
);
