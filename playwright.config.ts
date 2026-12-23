import { defineConfig, devices } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
const port = process.env.E2E_PORT || "3110";
const url = "http://127.0.0.1:" + port;
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: url,
    trace: "retain-on-failure",
    ...devices["Desktop Chrome"],
    launchOptions: process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : {},
  },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port " + port,
    url,
    timeout: 120000,
    reuseExistingServer: false,
    env: {
      NEXT_PUBLIC_APP_URL: url,
      APP_URL: url,
      BOOKINGPRO_MODE: "local",
      BOOKINGPRO_TRUST_PROXY: "0",
      BOOKINGPRO_PORTFOLIO_DEMO: "0",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
      LOCAL_ADMIN_EMAIL: "test@bookingpro.test",
      LOCAL_ADMIN_PASSWORD: "E2E-isolated-password!",
      LOCAL_SESSION_SECRET: randomUUID() + randomUUID(),
      BOOKINGPRO_DB_FILE: join(
        process.cwd(),
        "data",
        "e2e-" + randomUUID() + ".sqlite",
      ),
      BOOKINGPRO_EMPTY_DEMO: "1",
      NEXT_PUBLIC_SUPABASE_URL: "",
      SUPABASE_SECRET_KEY: "",
      SUPABASE_SERVICE_ROLE_KEY: "",
      TELEGRAM_BOT_TOKEN: "",
      TELEGRAM_BOT_USERNAME: "",
    },
  },
});
