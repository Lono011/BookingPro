import { expect, test } from "@playwright/test";

test("BookingPro identity and minimal home sections", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".public-header .public-brand")).toHaveText("BookingPro");
  await expect(page.locator(".organic-hero-title")).toContainText("Запись");
  await expect(page.locator("#quick-booking .p-quick-booking")).toBeVisible();
  await expect(page.getByRole("heading", { name: /Контакты/ })).toBeVisible();
  await expect(page.locator(".organic-benefits, .organic-services, .organic-team, .organic-steps, .public-demo-bar")).toHaveCount(0);
  await expect(page.getByText("NORTH STUDIO")).toHaveCount(0);
});

test("minimal homepage and booking form fit mobile and desktop", async ({ page }) => {
  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.locator(".organic-hero-title")).toBeVisible();
    await expect(page.locator("#quick-booking .p-quick-booking")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.locator("#contacts").scrollIntoViewIfNeeded();
    await expect(page.locator("#contacts")).toBeVisible();
  }
});

test("reduced motion preference disables reveal movement", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".organic-hero-content")).toHaveCSS("transform", "none");
});
