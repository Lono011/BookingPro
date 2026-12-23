import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const url = process.env.SCREENSHOT_URL || "http://localhost:3000";
if (!process.env.LOCAL_ADMIN_EMAIL || !process.env.LOCAL_ADMIN_PASSWORD)
  throw Error("Run local setup first.");
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : {}),
});
await mkdir("docs/screenshots", { recursive: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 1,
  });
  page.on("pageerror", (error) => console.error("Page error:", error.message));
  await page.goto(url);
  await page.locator(".p-quick-booking").waitFor();
  for(const day of await page.locator(".p-quick-day").all()) {
    await day.click();
    await page.locator(".p-quick-booking .p-skeleton").first().waitFor({state:"detached"});
    if(await page.locator(".p-quick-times .p-time-button").count()) break;
  }
  await page.screenshot({ path: "docs/screenshots/home.png", fullPage: true });
  await page.goto(url + "/booking");
  await page
    .getByRole("button", { name: /Мужская стрижка/ })
    .first()
    .click();
  await page.locator(".p-calendar-day:enabled").first().waitFor();
  await page.locator(".p-calendar-day:enabled").first().click();
  await page.locator(".p-time-button").first().waitFor();
  await page.mouse.move(0, 0);
  await page.screenshot({
    path: "docs/screenshots/booking.png",
    fullPage: true,
  });
  await page.locator(".p-time-button").first().click();
  await page.getByRole("button",{name:"К контактам"}).click();
  await page.screenshot({path:"docs/screenshots/contacts.png",fullPage:true});
  await page.goto(url + "/admin/login");
  await page.screenshot({ path: "docs/screenshots/login.png", fullPage: true });
  await page
    .getByLabel("Электронная почта")
    .fill(process.env.LOCAL_ADMIN_EMAIL);
  await page
    .getByLabel("Пароль", { exact: false })
    .first()
    .fill(process.env.LOCAL_ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Войти" }).click();
  await page.waitForURL("**/admin");
  await page.waitForTimeout(800);
  await page.screenshot({
    path: "docs/screenshots/dashboard.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Тёмная тема" }).click();
  await page.waitForTimeout(300);
  await page.screenshot({
    path: "docs/screenshots/dashboard-dark.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Светлая тема" }).click();
  await page.goto(url + "/admin/calendar");
  await page.waitForTimeout(800);
  await page.screenshot({
    path: "docs/screenshots/calendar.png",
    fullPage: true,
  });
  await page.goto(url + "/admin/bookings");
  await page.waitForTimeout(500);
  await page.screenshot({path:"docs/screenshots/records.png",fullPage:true});
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url + "/admin");
  await page.locator(".bp-metrics").waitFor();
  await page.screenshot({path:"docs/screenshots/mobile-crm.png",fullPage:true});
  await page.goto(url + "/booking");
  await page.getByRole("button",{name:/Мужская стрижка/}).first().click();
  await page.locator(".p-calendar-day:enabled").first().waitFor();
  await page.locator(".p-calendar-day:enabled").first().click();
  await page.screenshot({path:"docs/screenshots/mobile-booking.png",fullPage:true});
  await page.goto(url);
  await page.locator(".p-quick-booking").waitFor();
  for(const day of await page.locator(".p-quick-day").all()) {
    await day.click();
    await page.locator(".p-quick-booking .p-skeleton").first().waitFor({state:"detached"});
    if(await page.locator(".p-quick-times .p-time-button").count()) break;
  }
  await page.screenshot({
    path: "docs/screenshots/mobile.png",
    fullPage: true,
  });
  console.log("Captured actual app screenshots.");
} finally {
  await browser.close();
}
