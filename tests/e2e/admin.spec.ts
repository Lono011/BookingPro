import { test, expect } from "@playwright/test";
import type { AdminData } from "../../lib/types";

test("admin route guard, service and staff CRUD, booking management and settings", async ({
  page,
}) => {
  const nameSuffix = Date.now().toString().slice(-6);
  const serviceName = "Услуга QA " + nameSuffix;
  const staffName = "Специалист QA " + nameSuffix;
  await page.goto("/admin/services");
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.getByLabel("Электронная почта").fill("test@bookingpro.test");
  await page
    .locator('input[autocomplete="current-password"]')
    .fill("E2E-isolated-password!");
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.locator(".bp-metrics")).toBeVisible();

  await page.goto("/admin/services");
  await page.getByRole("button", { name: "Добавить услугу" }).click();
  await page.getByLabel("Название", { exact: true }).fill(serviceName);
  await page
    .getByLabel("Описание", { exact: true })
    .fill("Тестовая услуга, создана в E2E.");
  await page.getByLabel("Цена (RUB)", { exact: true }).fill("1500");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByText(serviceName, { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Редактировать " + serviceName })
    .click();
  await page.getByLabel("Цена (RUB)", { exact: true }).fill("1600");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(
    page.getByRole("row").filter({ hasText: serviceName }),
  ).toContainText(/1\s?600/);

  await page.goto("/admin/staff");
  await page.getByRole("button", { name: "Добавить сотрудника" }).click();
  await page.getByLabel("Имя", { exact: true }).fill(staffName);
  await page.getByLabel("Должность", { exact: true }).fill("QA мастер");
  await page.getByLabel(serviceName, { exact: true }).check();
  await page.getByRole("button", { name: "График", exact: true }).click();
  await expect(page.getByText("Понедельник", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: staffName, exact: true }),
  ).toBeVisible();

  const data = (await (
    await page.request.get("/api/admin/data")
  ).json()) as AdminData;
  const svc = data.services.find((s) => s.name === serviceName)!;
  const member = data.staff.find((s) => s.name === staffName)!;
  expect(member.serviceIds).toContain(svc.id);
  const nextDate = new Date();
  nextDate.setUTCDate(nextDate.getUTCDate() + 1);
  while (nextDate.getUTCDay() === 0 || nextDate.getUTCDay() === 6)
    nextDate.setUTCDate(nextDate.getUTCDate() + 1);
  const date = nextDate.toISOString().slice(0, 10);

  await page.goto("/admin/bookings");
  await page.getByRole("button", { name: "Новая запись" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Услуга", { exact: true }).selectOption(svc.id);
  await dialog
    .getByLabel("Специалист", { exact: true })
    .selectOption(member.id);
  await dialog.getByLabel("Дата", { exact: true }).fill(date);
  await expect(dialog.locator(".bp-slot").first()).toBeVisible();
  await dialog.locator(".bp-slot").first().click();
  const customerName = "Клиент QA " + nameSuffix;
  await dialog.getByLabel("Имя клиента").fill(customerName);
  await dialog.getByLabel("Телефон", { exact: true }).fill("+70000000123");
  await dialog
    .getByLabel("Клиент согласился на обработку контактных данных")
    .check();
  await dialog.getByRole("button", { name: "Создать запись" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByLabel("Поиск записи").fill(customerName);
  await expect(
    page.getByRole("row").filter({ hasText: customerName }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Открыть запись " + customerName })
    .click();
  await page
    .getByRole("button", { name: "Отменить запись", exact: true })
    .click();
  await page.getByRole("button", { name: "Подтвердить", exact: true }).click();
  await expect(
    page.getByRole("row").filter({ hasText: customerName }),
  ).toContainText("Отменена");

  await page.goto("/admin/customers");
  await page.getByLabel("Поиск клиентов").fill(customerName);
  await expect(page.getByText(customerName, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "История " + customerName }).click();
  await expect(page.getByRole("dialog")).toContainText("Отменена");

  await page.goto("/admin/settings");
  await page.getByRole("button", { name: "Бронирование", exact: true }).click();
  await expect(page.getByLabel("Временной шаг, мин")).toBeVisible();
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Изменения сохранены" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Безопасность", exact: true }).click();
  await page
    .getByRole("button", { name: "Выйти из аккаунта", exact: true })
    .click();
  await expect(page).toHaveURL(/\/admin\/login/);
});

test("admin dashboard responsive at supported widths", async ({ page }) => {
  await page.request.post("/api/admin/login", {
    data: { email: "test@bookingpro.test", password: "E2E-isolated-password!" },
  });
  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/admin");
    await expect(page.locator(".bp-metrics")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
    ).toBe(false);
  }
});

test("day and week calendar navigation and responsive CRM menu", async ({ page }) => {
  await page.request.post("/api/admin/login", {data:{email:"test@bookingpro.test",password:"E2E-isolated-password!"}});
  await page.setViewportSize({width:768,height:900});
  await page.goto("/admin/calendar");
  await expect(page.getByRole("button",{name:"День",exact:true})).toHaveAttribute("aria-pressed","true");
  await page.getByRole("button",{name:"Неделя",exact:true}).click();
  await expect(page.getByRole("button",{name:"Неделя",exact:true})).toHaveAttribute("aria-pressed","true");
  await expect(page.locator(".bp-time-head")).toHaveCount(8);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth > innerWidth)).toBe(false);
  await page.setViewportSize({width:390,height:844});
  await page.getByRole("button",{name:"Открыть меню"}).click();
  await expect(page.getByRole("navigation",{name:"Административная навигация"})).toBeVisible();
  await page.getByRole("link",{name:"Все записи",exact:true}).click();
  await expect(page).toHaveURL(/\/admin\/bookings$/);
});

test("calendar cell opens a new booking with date and specialist", async ({page})=>{
  await page.request.post("/api/admin/login",{data:{email:"test@bookingpro.test",password:"E2E-isolated-password!"}});
  await page.goto("/admin/calendar");
  await page.getByRole("button",{name:"Следующий период"}).click();
  const cell=page.locator(".bp-calendar-add").first();
  await expect(cell).toBeAttached();
  await cell.hover();
  await cell.click();
  const dialog=page.getByRole("dialog");
  await expect(dialog.getByRole("heading",{name:"Новая запись"})).toBeVisible();
  expect(await dialog.getByLabel("Специалист",{exact:true}).inputValue()).not.toBe("");
  expect(await dialog.getByLabel("Дата",{exact:true}).inputValue()).not.toBe("");
});
