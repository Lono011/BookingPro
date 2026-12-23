# Telegram
## Local desktop setup (no public server or HTTPS tunnel)
1. Run `npm run setup:local` once. Node.js 24 LTS (latest patch) is recommended.
2. Run `Connect-Telegram.bat` or `npm run telegram:setup`. Enter a fresh BotFather token and your private Telegram user/chat ID. The script validates the token with getMe, automatically retrieves the username, and stores the credentials only in the ignored `.env.local`.
3. Open the bot in Telegram and press Start or send /start. Telegram does not allow bots to initiate a private conversation. If the test says chat not found, confirm the user ID and send /start before testing again.
4. Launch `Start-BookingPro.bat` or `npm run local`. The local app and Telegram long-polling worker start together. Keep the terminal open. The worker forwards updates to the existing secret-protected local endpoint and processes pending notifications every ~30 seconds. It refuses to delete or override an existing remote webhook.
5. In CRM → Settings → Telegram, send a test message. Create a test booking, open the deep link on the confirmation page, then check /mybookings and /cancel.
6. If needed, launch the app separately and run `npm run telegram:local` in another terminal. Never run two polling workers for the same bot.
## Production HTTPS deployment
- Set TELEGRAM_BOT_TOKEN, TELEGRAM_BOT_USERNAME (without @), TELEGRAM_WEBHOOK_SECRET, optional TELEGRAM_ADMIN_CHAT_ID and CRON_SECRET as private server environment variables. Set APP_URL to the real HTTPS deployment.
- Register the webhook with `npm run telegram:webhook` (using the deployment environment configuration).
- Schedule POST /api/cron/notifications with Authorization: Bearer CRON_SECRET every 5–15 minutes. Demo GitHub workflow: BOOKINGPRO_CRON_ENABLED=true and the corresponding URL and secret.
- Hosted connectivity, token ownership and real booking flow need verification before onboarding clients.
## Security and verification
Never commit or distribute .env.local. Rotate any token shared in chat, and configure the replacement locally. Webhook and polling are mutually exclusive. Webhook updates have persisted deduplication and notification jobs use bounded retries; delivery is not exactly-once. Network failure after update claim can prevent a reply; the user can send a new command.
