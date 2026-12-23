import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { chromium } from "@playwright/test";
const temp = await mkdtemp(join(tmpdir(), "bookingpro-load-"));
const dbPath = join(temp, "benchmark.sqlite");
const port = process.env.BENCHMARK_PORT || "3120";
const url = "http://127.0.0.1:" + port;
const credentials = { email: "load@bookingpro.test", password: randomUUID() };
const begin = performance.now();
const child = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    port,
  ],
  {
    env: {
      ...process.env,
      NEXT_PUBLIC_APP_URL: url,
      NEXT_PUBLIC_SUPABASE_URL: "",
      SUPABASE_SECRET_KEY: "",
      SUPABASE_SERVICE_ROLE_KEY: "",
      BOOKINGPRO_DB_FILE: dbPath,
      BOOKINGPRO_EMPTY_DEMO: "1",
      LOCAL_ADMIN_EMAIL: credentials.email,
      LOCAL_ADMIN_PASSWORD: credentials.password,
      LOCAL_SESSION_SECRET: randomUUID() + randomUUID(),
      TELEGRAM_BOT_TOKEN: "",
      TELEGRAM_ADMIN_CHAT_ID: "",
    },
    stdio: "ignore",
  },
);
let browser;
try {
  let catalog;
  for (let i = 0; i < 100; i++) {
    try {
      const response = await fetch(url + "/api/public/business");
      if (response.ok) {
        catalog = await response.json();
        break;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  if (!catalog)
    throw Error("Local server failed to start. Run npm run build first.");
  const coldStartMs = Math.round(performance.now() - begin);
  if (catalog.mode !== "demo")
    throw Error("Unexpected data mode; aborted before writing.");
  const db = new DatabaseSync(dbPath);
  const statement = db.prepare(
    "INSERT INTO bookings(id,staff_id,starts_at,occupied_until,status,payload) VALUES(?,?,?,?,?,?)",
  );
  const count = 750;
  db.exec("BEGIN IMMEDIATE");
  for (let i = 0; i < count; i++) {
    const service = catalog.services[0],
      member = catalog.staff[i % catalog.staff.length],
      id = randomUUID();
    const starts =
      Date.now() -
      3 * 86400000 -
      Math.floor(i / catalog.staff.length) * 90 * 60000;
    const ends = starts + service.duration * 60000,
      iso = new Date(starts).toISOString();
    const booking = {
      id,
      serviceId: service.id,
      staffId: member.id,
      serviceName: service.name,
      staffName: member.name,
      customerName: "QA-" + String(i).padStart(4, "0"),
      phone: "+700" + String(i).padStart(8, "0"),
      note: "Synthetic benchmark",
      date: iso.slice(0, 10),
      time: iso.slice(11, 16),
      startsAt: iso,
      endsAt: new Date(ends).toISOString(),
      occupiedUntil: new Date(ends).toISOString(),
      status: "completed",
      price: service.price,
      customerId: randomUUID(),
    };
    statement.run(
      id,
      member.id,
      starts,
      ends,
      booking.status,
      JSON.stringify(booking),
    );
  }
  db.exec("COMMIT");
  db.close();
  browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : {}),
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const login = await page.request.post(url + "/api/admin/login", {
    data: credentials,
  });
  if (!login.ok()) throw Error("Benchmark login failed.");
  const apiStart = performance.now();
  const api = await page.request.get(url + "/api/admin/data");
  const data = await api.json();
  const apiMs = Math.round(performance.now() - apiStart);
  if (data.bookings?.length !== count)
    throw Error("Benchmark data count mismatch");
  const uiStart = performance.now();
  await page.goto(url + "/admin/bookings");
  await page.getByText("1–12 из 750", { exact: true }).waitFor();
  const uiMs = Math.round(performance.now() - uiStart);
  const pageStart = performance.now();
  await page.getByRole("button", { name: "Следующая страница" }).click();
  await page.getByText("13–24 из 750", { exact: true }).waitFor();
  const paginationMs = Math.round(performance.now() - pageStart);
  const searchStart = performance.now();
  await page.getByLabel("Поиск записи").fill("QA-0749");
  await page.getByText("QA-0749", { exact: true }).waitFor();
  const searchMs = Math.round(performance.now() - searchStart);
  console.log(
    JSON.stringify(
      { records: count, coldStartMs, apiMs, uiMs, paginationMs, searchMs },
      null,
      2,
    ),
  );
} finally {
  await browser?.close();
  child.kill();
  await new Promise((resolve) => setTimeout(resolve, 500));
  await rm(temp, { recursive: true, force: true });
}
