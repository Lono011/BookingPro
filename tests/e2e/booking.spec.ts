import { test, expect } from "@playwright/test";
import type { PublicData, Slot } from "../../lib/types";
const login = {
  email: "test@bookingpro.test",
  password: "E2E-isolated-password!",
};
test("isolated API conflict, authorization and cancellation", async ({
  request,
}) => {
  expect((await request.get("/api/admin/data")).status()).toBe(401);
  expect(
    (
      await request.post("/api/admin/login", {
        data: login,
        headers: {
          Origin: "https://untrusted.example",
          "Sec-Fetch-Site": "cross-site",
        },
      })
    ).status(),
  ).toBe(403);
  expect(
    (await request.post("/api/cron/notifications", { data: {} })).status(),
  ).toBe(401);
  const catalog = (await (
    await request.get("/api/public/business")
  ).json()) as PublicData;
  const service = catalog.services[0],
    member = catalog.staff.find((s) => s.serviceIds.includes(service.id))!;
  let slot: Slot | undefined,
    date = "";
  for (let offset = 1; offset <= 7 && !slot; offset++) {
    date = new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
    const result = await request.get("/api/public/availability", {
      params: { serviceId: service.id, staffId: member.id, date },
    });
    slot = (await result.json()).slots?.[0];
  }
  expect(slot).toBeTruthy();
  const booking = {
    serviceId: service.id,
    staffId: member.id,
    date,
    time: slot!.time,
    startsAt: slot!.startsAt,
    name: "Тестовый клиент",
    phone: "+70000000091",
    note: "e2e",
    consent: true,
  };
  const results = await Promise.all([
    request.post("/api/public/bookings", { data: booking }),
    request.post("/api/public/bookings", { data: booking }),
  ]);
  expect(results.map((r) => r.status()).sort()).toEqual([201, 409]);
  const result = await results.find((r) => r.status() === 201)!.json();
  expect(result.booking).not.toHaveProperty("phone");
  expect(result.booking).not.toHaveProperty("customerId");
  expect(result.booking).not.toHaveProperty("note");
  expect(result).not.toHaveProperty("linkToken");
  expect(
    (await request.post("/api/admin/login", { data: login })).ok(),
  ).toBeTruthy();
  const data = await (await request.get("/api/admin/data")).json();
  expect(
    data.bookings.some((b: { id: string }) => b.id === result.booking.id),
  ).toBeTruthy();
  expect(
    (
      await request.patch("/api/admin/bookings", {
        data: { id: result.booking.id, status: "cancelled" },
      })
    ).ok(),
  ).toBeTruthy();
  const available = await (
    await request.get("/api/public/availability", {
      params: { serviceId: service.id, staffId: member.id, date },
    })
  ).json();
  expect(
    available.slots.some((x: Slot) => x.startsAt === slot!.startsAt),
  ).toBeTruthy();
});
test("public booking wizard and admin view", async ({ page }) => {
  await page.goto("/booking");
  await page
    .getByRole("button", { name: /Мужская стрижка/ })
    .first()
    .click();
  await page.getByRole("button", { name: /Любой специалист/ }).click();
  await expect(page.locator(".p-calendar-day:enabled").first()).toBeVisible({
    timeout: 20000,
  });
  await page.locator(".p-calendar-day:enabled").first().click();
  await expect(page.locator(".p-time-button").first()).toBeVisible();
  await page.locator(".p-time-button").first().click();
  await page.getByRole("button", { name: "К контактам" }).filter({visible: true}).click();
  await page.locator("#client-name").fill("Клиент из браузера");
  await page.locator("#client-phone").fill("+70000000092");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Подтвердить запись" }).click();
  await expect(page.getByRole("heading", { name: "Вы записаны!" })).toBeVisible(
    { timeout: 15000 },
  );
  await page.goto("/admin/login");
  await page.getByLabel("Электронная почта").fill(login.email);
  await page
    .getByLabel("Пароль", { exact: false })
    .first()
    .fill(login.password);
  await page.getByRole("button", { name: "Войти" }).click();
  await page.waitForURL("**/admin");
  await page.goto("/admin/bookings");
  await expect(page.getByText("Клиент из браузера").first()).toBeVisible();
});
test("responsive public page is not wider than viewport", async ({ page }) => {
  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    );
    await expect(page.locator(".public-header .public-brand")).toHaveText("BookingPro");
    await expect(page.locator(".organic-hero-title")).toBeVisible();
    await expect(page.locator(".organic-hero img")).toHaveCount(0);
    expect(over).toBe(false);
  }
});

test("quick booking keeps selected visit and mobile contacts", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  for (const day of await page.locator(".p-quick-day").all()) {
    await day.click();
    await expect(page.locator(".p-quick-booking .p-skeleton")).toHaveCount(0, {timeout: 15000});
    if (await page.locator(".p-quick-times .p-time-button").count()) break;
  }
  const time = page.locator(".p-quick-times .p-time-button").first();
  await expect(time).toBeVisible();
  const selected = await time.textContent();
  await time.click();
  await page.getByRole("link", {name:"Проверить визит"}).click();
  await expect(page.locator("#client-name")).toBeVisible({timeout:15000});
  await expect(page.locator(".p-summary")).toContainText(selected || "");
  await expect(page.getByRole("button",{name:"Подтвердить запись"})).toBeDisabled();
  await page.getByRole("button",{name:"Изменить визит"}).click();
  await expect(page.locator(".p-time-button.p-selected")).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth > innerWidth)).toBe(false);
});

test("time periods filter actual slots and preserve mobile selection", async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto("/booking");
  await page.getByRole("button",{name:/Мужская стрижка/}).first().click();
  await expect(page.locator(".p-calendar-day:enabled").first()).toBeVisible({timeout:15000});
  await page.locator(".p-calendar-day:enabled").first().click();
  const selectedDay = page.locator(".p-calendar-day.p-selected");
  await selectedDay.hover();
  const selectedStyles = await selectedDay.evaluate((element) => {
    const css = getComputedStyle(element);
    return { foreground: css.color, background: css.backgroundColor };
  });
  const luminance = (css: string) => {
    const channels = css.startsWith("color(srgb") ? css.match(/\d+(?:\.\d+)?/g)!.slice(0, 3).map((value) => Number(value) * 255) : css.match(/\d+(?:\.\d+)?/g)!.slice(0, 3).map(Number);
    return channels.reduce((sum, channel, i) => {
      const c = channel / 255;
      return sum + [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    }, 0);
  };
  const contrast = (Math.max(luminance(selectedStyles.foreground), luminance(selectedStyles.background)) + 0.05) /
    (Math.min(luminance(selectedStyles.foreground), luminance(selectedStyles.background)) + 0.05);
  expect(contrast).toBeGreaterThanOrEqual(4.5);
  const labels = await page.locator(".p-periods button").allTextContents();
  expect(labels.length).toBeGreaterThan(0);
  const target=page.locator(".p-periods button").last();
  await target.click();
  await expect(target).toHaveAttribute("aria-pressed","true");
  const period=(await target.textContent())||"";
  const times=await page.locator(".p-slot-grid button").allTextContents();
  expect(times.length).toBeGreaterThan(0);
  for(const time of times){
    const hour=Number(time.slice(0,2));
    expect(period.startsWith("Утро")?hour<12:period.startsWith("День")?hour>=12&&hour<17:hour>=17).toBe(true);
  }
  await page.locator(".p-slot-grid button").first().click();
  await expect(page.locator(".p-choose-actions")).toContainText(times[0]);
  await page.getByRole("button",{name:"К контактам"}).click();
  await expect(page.locator("#client-name")).toBeVisible();
  await expect(page.locator(".p-summary")).toContainText(times[0]);
});

test('release hardening: CSP, minimal receipt, origin validation and revoked session', async ({ request, page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', e => pageErrors.push(e.message));
  const response = await page.goto('/admin/login');
  const csp = response?.headers()['content-security-policy'] || '';
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("'strict-dynamic'");
  const nonce = csp.match(/'nonce-([^']+)'/)?.[1];
  expect(nonce).toBeTruthy();
  expect(await page.locator('script[nonce]').first().evaluate(s => (s as HTMLScriptElement).nonce)).toBe(nonce);
  expect((await request.post('/api/admin/login', {data: login, headers: { Origin: 'https://evil.example', 'X-Forwarded-Host': 'evil.example', 'X-Forwarded-Proto': 'https' }})).status()).toBe(403);
  expect((await request.post('/api/admin/login', {data: login})).status()).toBe(200);
  const token = (await request.storageState()).cookies.find(c => c.name === 'bp_session');
  expect(token?.httpOnly).toBe(true);
  expect(token?.sameSite).toBe('Strict');
  expect((await request.post('/api/admin/logout')).status()).toBe(200);
  expect((await request.get('/api/admin/data', {headers: { Cookie: `bp_session=${token?.value}` }})).status()).toBe(401);
  expect((await request.get('/api/health')).status()).toBe(200);
  expect(pageErrors).toEqual([]);
});
