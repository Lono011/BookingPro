const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const base = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL;
if (!token || !secret || !base?.startsWith("https://")) {
  console.error(
    "Set TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET and an HTTPS APP_URL first.",
  );
  process.exit(1);
}
try {
  const response = await fetch(
    "https://api.telegram.org/bot" + token + "/setWebhook",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: base.replace(/\/$/, "") + "/api/telegram/webhook",
        secret_token: secret,
        allowed_updates: ["message", "callback_query"],
      }),
    },
  );
  const data = await response.json();
  if (!response.ok || !data.ok) throw Error("Webhook setup failed.");
  console.log("Telegram webhook registered.");
} catch {
  console.error("Telegram webhook setup failed. Verify configuration.");
  process.exit(1);
}
