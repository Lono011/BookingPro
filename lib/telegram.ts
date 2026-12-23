import "server-only";
import {
  consumeLinkToken,
  getTelegramBookings,
  cancelTelegramBooking,
  claimTelegramUpdate,
  claimNotificationJobs,
  finishNotificationJob,
} from "./data";
import { z } from "zod";
import { runtimeConfig } from "./runtime-config";
const telegramSchema = z.object({
  update_id: z.number().int().nonnegative(),
  message: z
    .object({
      chat: z.object({ id: z.number().int(), type: z.string().optional() }),
      text: z.string().max(4096).optional(),
    })
    .optional(),
  callback_query: z
    .object({
      id: z.string(),
      from: z.object({ id: z.number().int() }),
      data: z.string().max(128).optional(),
    })
    .optional(),
});
export const telegramConfigured = () =>
  Boolean(
    !runtimeConfig().portfolioDemo &&
    process.env.TELEGRAM_BOT_TOKEN &&
    process.env.TELEGRAM_BOT_USERNAME &&
    process.env.TELEGRAM_WEBHOOK_SECRET,
  );
type Button = { text: string; callback_data?: string; url?: string };
async function request(method: string, payload: object) {
  if (!process.env.TELEGRAM_BOT_TOKEN)
    throw Error("Telegram is not configured");
  const response = await fetch(
    "https://api.telegram.org/bot" +
      process.env.TELEGRAM_BOT_TOKEN +
      "/" +
      method,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    },
  );
  const result = await response.json();
  if (!response.ok || !result.ok)
    throw Error("Telegram API rejected the request");
}
export async function sendMessage(
  chatId: string | number,
  text: string,
  buttons?: Button[][],
) {
  await request("sendMessage", {
    chat_id: chatId,
    text,
    ...(buttons ? { reply_markup: { inline_keyboard: buttons } } : {}),
  });
}
const menu: Button[][] = [
  [
    { text: "Мои записи", callback_data: "bookings" },
    { text: "Отменить запись", callback_data: "cancel" },
  ],
];
function details(b: {
  serviceName: string;
  date: string;
  time: string;
  staffName: string;
}) {
  return [b.serviceName, b.date + " · " + b.time, b.staffName].join("\n");
}
export async function handleTelegram(raw: unknown) {
  const update = telegramSchema.parse(raw);
  if (!(await claimTelegramUpdate(update.update_id))) return;
  const message = update.message,
    callback = update.callback_query;
  if (message?.chat.type && message.chat.type !== "private") return;
  const chatId = String(callback?.from.id ?? message?.chat.id ?? "");
  if (!chatId) return;
  const text = (callback?.data ?? message?.text ?? "").trim();
  if (callback)
    await request("answerCallbackQuery", { callback_query_id: callback.id });
  if (text.startsWith("/start ")) {
    const token = text.split(/\s+/)[1] || "";
    if (!/^[A-Za-z0-9_-]{20,128}$/.test(token)) {
      await sendMessage(chatId, "Ссылка недействительна.", menu);
      return;
    }
    const booking = await consumeLinkToken(token, chatId);
    await sendMessage(
      chatId,
      booking
        ? "Запись подключена.\n\n" + details(booking)
        : "Ссылка недействительна или уже использована.",
      menu,
    );
  } else if (
    text === "/mybookings" ||
    text === "bookings" ||
    text === "/cancel" ||
    text === "cancel"
  ) {
    const bookings = await getTelegramBookings(chatId);
    if (!bookings.length) {
      await sendMessage(
        chatId,
        "У вас нет будущих записей, связанных с ботом.",
        menu,
      );
      return;
    }
    const cancel = text === "cancel" || text === "/cancel";
    await sendMessage(
      chatId,
      bookings.map(details).join("\n\n"),
      cancel
        ? bookings.map((b) => [
            {
              text: "Отменить " + b.date + " " + b.time,
              callback_data: "confirm:" + b.id,
            },
          ])
        : menu,
    );
  } else if (text.startsWith("confirm:")) {
    const id = text.slice(8);
    const bookings = await getTelegramBookings(chatId);
    if (!bookings.some((b) => b.id === id)) {
      await sendMessage(chatId, "Запись не найдена.", menu);
      return;
    }
    await sendMessage(chatId, "Подтвердите отмену записи.", [
      [
        { text: "Да, отменить", callback_data: "cancel:" + id },
        { text: "Нет", callback_data: "bookings" },
      ],
    ]);
  } else if (text.startsWith("cancel:")) {
    try {
      const booking = await cancelTelegramBooking(text.slice(7), chatId);
      await sendMessage(chatId, "Запись отменена.\n" + details(booking), menu);
    } catch {
      await sendMessage(
        chatId,
        "Отменить запись не удалось. Проверьте правила отмены или обратитесь в студию.",
        menu,
      );
    }
  } else {
    const buttons = [...menu];
    const url = runtimeConfig().appUrl.origin;
    if (url?.startsWith("https://"))
      buttons.push([
        { text: "Записаться", url: url.replace(/\/$/, "") + "/booking" },
      ]);
    await sendMessage(
      chatId,
      "BookingPro\n\nОткройте ссылку из подтверждения записи, чтобы подключить напоминания.\n\n/mybookings — мои записи\n/cancel — отмена\n/help — помощь",
      buttons,
    );
  }
}
export async function processNotifications() {
  if (!telegramConfigured())
    return { processed: 0, skipped: "Telegram not configured" };
  const jobs = await claimNotificationJobs();
  let sent = 0,
    failed = 0;
  for (const job of jobs) {
    try {
      const text =
        (job.type.includes("cancel")
          ? "Запись отменена"
          : job.type.includes("reminder")
            ? "Напоминание о визите"
            : "Новая запись") +
        "\n\n" +
        details(job.booking);
      await sendMessage(job.chatId, text);
      await finishNotificationJob(job.id);
      sent++;
    } catch {
      await finishNotificationJob(
        job.id,
        "Telegram delivery failed; retry may duplicate a message",
      );
      failed++;
    }
  }
  return { processed: jobs.length, sent, failed };
}
