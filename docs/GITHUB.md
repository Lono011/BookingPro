# Publishing BookingPro V8 to GitHub

**Target:** `Lono011/BookingPro` — a new public repository for your portfolio.

## Windows: quick publication

1. Install [Git for Windows](https://git-scm.com/downloads/win) and [GitHub CLI](https://cli.github.com/) (or run `winget install --id GitHub.cli --source winget`).
2. In the **project root**, double-click `Publish-BookingPro.cmd`.
3. Authorize your `Lono011` GitHub account in the browser when prompted. The script checks the logged-in username, initializes Git, commits the files, creates a **public** repository, and pushes to `main` without force-pushing.
4. Open [github.com/Lono011/BookingPro](https://github.com/Lono011/BookingPro) and check **Actions → CI**. A pushed repository is not proof that the production build passes.

If a repository with the same name already exists, the script deliberately stops rather than replacing its history. Do not upload `.env.local`, database contents, private keys or bot tokens.

## Portfolio repository presentation

**Description:** Full-stack online booking platform with protected CRM, Next.js, TypeScript, SQLite/Supabase and Telegram integration.

**Suggested topics:** `nextjs`, `typescript`, `booking-system`, `crm`, `supabase`, `postgresql`, `telegram-bot`, `admin-dashboard`, `fullstack`.

The README includes older real application screenshots, clearly identified as earlier versions, and a static layout preview. Replace these with actual V8 screenshots after running the live app. A successful GitHub upload does **not** deploy the app: GitHub Pages cannot host the Next.js API and database used here. For a live demo, follow [deployment instructions](DEPLOYMENT.md), publish fictional data only and protect the admin area.

## Alternative with command line

```bash
gh auth login -h github.com -w -p https
git init -b main
git add .
git diff --cached --stat
git commit -m "feat: publish BookingPro v0.8 portfolio release"
gh repo create Lono011/BookingPro --public --source=. --remote=origin --push
```

GitHub CLI must already be installed and logged into the correct account. Never force-push an existing repository without reviewing its history.
