import { NextResponse } from "next/server";
import { z } from "zod";
import { clientKey, sameOrigin } from "@/lib/request-security";
import { ConfigError, runtimeConfig } from "@/lib/runtime-config";
import { normalizePhone } from "@/lib/booking";
import { connected, equal, session, login, logout } from "@/lib/auth";
import {
  getPublicData,
  availability,
  createBooking,
  getAdminData,
  saveService,
  saveStaff,
  saveSettings,
  updateBooking,
  rateLimit,
} from "@/lib/data";
import {
  bookingSchema,
  availabilitySchema,
  loginSchema,
  serviceSchema,
  staffSchema,
  settingsSchema,
  patchSchema,
} from "@/lib/validation";
import {
  telegramConfigured,
  sendMessage,
  handleTelegram,
  processNotifications,
} from "@/lib/telegram";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ path: string[] }> };
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
const fail = (code: string, message: string, status = 400) =>
  json({ success: false, error: { code, message } }, status);
async function body(request: Request, max = 32768) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json")
    throw new HttpError("INVALID_BODY", "Требуется JSON", 415);
  if (Number(request.headers.get("content-length") || 0) > max)
    throw new HttpError("TOO_LARGE", "Запрос слишком большой", 413);
  const reader = request.body?.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  if (reader) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > max) {
        await reader.cancel();
        throw new HttpError("TOO_LARGE", "Запрос слишком большой", 413);
      }
      chunks.push(value);
    }
  }
  const buffer = Buffer.concat(chunks, total);
  try {
    return JSON.parse(new TextDecoder().decode(buffer)) as unknown;
  } catch {
    throw new HttpError("INVALID_BODY", "Некорректный JSON", 400);
  }
}
class HttpError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
async function limit(
  request: Request,
  kind: string,
  count: number,
  seconds: number,
) {
  if (!(await rateLimit(kind + ":" + clientKey(request), count, seconds)))
    throw new HttpError(
      "RATE_LIMIT",
      "Слишком много запросов. Попробуйте позже.",
      429,
    );
}
async function dispatch(request: Request, context: Context) {
  try {
    const path = (await context.params).path.join("/"),
      method = request.method;
    const search = new URL(request.url).searchParams;
    const config = runtimeConfig();
    if (path === "health" && method === "GET") {
      await getPublicData();
      return json({ status: "ok" });
    }
    if (path === "telegram/webhook" && method === "POST") {
      const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
      if (
        !telegramConfigured() ||
        !secret ||
        !equal(
          request.headers.get("x-telegram-bot-api-secret-token") || "",
          secret,
        )
      )
        return fail("UNAUTHORIZED", "Доступ запрещён", 401);
      await handleTelegram(await body(request, 131072));
      return json({ ok: true });
    }
    if (path === "cron/notifications" && method === "POST") {
      const secret = process.env.CRON_SECRET;
      if (
        !secret ||
        !equal(request.headers.get("authorization") || "", "Bearer " + secret)
      )
        return fail("UNAUTHORIZED", "Доступ запрещён", 401);
      return json(await processNotifications());
    }
    if (method !== "GET" && !sameOrigin(request))
      return fail("CSRF", "Недопустимый источник запроса", 403);
    if (path === "public/business" && method === "GET")
      return json(await getPublicData());
    if (path === "public/services" && method === "GET")
      return json({ services: (await getPublicData()).services });
    if (path === "public/staff" && method === "GET")
      return json({ staff: (await getPublicData()).staff });
    if (path === "public/availability" && method === "GET") {
      await limit(request, "availability", 600, 60);
      const input = availabilitySchema.parse({
        serviceId: search.get("serviceId"),
        staffId: search.get("staffId") || "any",
        date: search.get("date"),
      });
      return json({
        slots: await availability(input.serviceId, input.staffId, input.date),
      });
    }
    if (path === "public/bookings" && method === "POST") {
      await limit(request, "bookings", 12, 600);
      const input = bookingSchema.parse(await body(request));
      const phone = normalizePhone(input.phone);
      if (config.portfolioDemo && !/^\+70000000\d{3}$/.test(phone))
        return fail("DEMO_PHONE", "Для демо используйте тестовый номер +7 000 000-00-01", 400);
      if (!(await rateLimit("booking-global", 60, 600)) || !(await rateLimit("booking-phone:" + phone, 4, 3600)))
        return fail("RATE_LIMIT", "Слишком много запросов. Попробуйте позже.", 429);
      const result = await createBooking(config.portfolioDemo ? { ...input, name: "Тестовый клиент", note: "" } : input);
      const telegramUrl =
        telegramConfigured() && result.linkToken
          ? "https://t.me/" +
            process.env.TELEGRAM_BOT_USERNAME +
            "?start=" +
            encodeURIComponent(result.linkToken)
          : undefined;
      const { id, serviceName, staffName, date, time, price, startsAt, endsAt } = result.booking;
      return json({ booking: { id, serviceName, staffName, date, time, price, startsAt, endsAt }, telegramUrl }, 201);
    }
    if (path === "admin/login" && method === "POST") {
      await limit(request, "login", 8, 600);
      const { email, password } = loginSchema.parse(await body(request));
      if (!(await rateLimit("login-global", 60, 600)) || !(await rateLimit("login-account:" + email.toLowerCase(), 10, 600)))
        return fail("RATE_LIMIT", "Слишком много запросов. Попробуйте позже.", 429);
      if (!(await login(email, password)))
        return fail(
          "LOGIN_FAILED",
          "Неверные данные входа или администратор не настроен",
          401,
        );
      return json({ success: true });
    }
    if (path.startsWith("admin/")) {
      const user = await session();
      if (path === "admin/session" && method === "GET")
        return json({
          authenticated: !!user,
          email: user?.email,
          mode: connected() ? "connected" : "local",
          telegramConfigured: telegramConfigured(),
        });
      if (!user)
        return fail("UNAUTHORIZED", "Войдите в административную панель", 401);
      if (path === "admin/logout" && method === "POST") {
        await logout();
        return json({ success: true });
      }
      if (path === "admin/data" && method === "GET")
        return json(await getAdminData());
      if (path === "admin/bookings" && method === "POST")
        return json(
          await createBooking(bookingSchema.parse(await body(request))),
          201,
        );
      if (path === "admin/bookings" && method === "PATCH") {
        const { id, ...input } = patchSchema.parse(await body(request));
        return json({ success: true, booking: await updateBooking(id, input) });
      }
      if (path === "admin/services" && method === "POST") {
        await saveService(serviceSchema.parse(await body(request)));
        return json({ success: true });
      }
      if (path === "admin/staff" && method === "POST") {
        await saveStaff(staffSchema.parse(await body(request)));
        return json({ success: true });
      }
      if (path === "admin/settings" && method === "POST") {
        await saveSettings(settingsSchema.parse(await body(request)));
        return json({ success: true });
      }
      if (path === "admin/telegram/test" && method === "POST") {
        if (!telegramConfigured() || !process.env.TELEGRAM_ADMIN_CHAT_ID)
          return fail("NOT_CONFIGURED", "Telegram не настроен", 409);
        await limit(request, "telegram-test", 3, 60);
        await sendMessage(
          process.env.TELEGRAM_ADMIN_CHAT_ID,
          "BookingPro: тестовое уведомление.",
        );
        return json({ success: true });
      }
    }
    return fail("NOT_FOUND", "Маршрут не найден", 404);
  } catch (error) {
    if (error instanceof ConfigError)
      return fail("NOT_CONFIGURED", "Сервис временно недоступен", 503);
    if (error instanceof z.ZodError)
      return fail(
        "VALIDATION",
        "Проверьте введённые данные: " +
          (error.issues[0]?.path.join(".") || "запрос"),
        400,
      );
    if (error instanceof HttpError)
      return fail(error.code, error.message, error.status);
    if (
      error instanceof Error &&
      "code" in error &&
      "status" in error &&
      typeof error.code === "string" &&
      typeof error.status === "number" &&
      error.status >= 400 &&
      error.status < 500
    )
      return fail(error.code, error.message, error.status);
    return fail(
      "SERVER_ERROR",
      "Не удалось выполнить операцию. Попробуйте снова.",
      500,
    );
  }
}
export const GET = dispatch;
export const POST = dispatch;
export const PATCH = dispatch;
