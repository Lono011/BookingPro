# V7 verification status

## Checked in artifact environment

- TSX syntax of changed files (`typescript.transpileModule`, global TypeScript 5.8).
- CSS parsing of `app/organic.css` (`tinycss2`).
- Separation of concerns: booking API, authorization, persistence, config, and tests are unchanged relative to V6 (excluding visual and documentation changes).
- No new third-party dependencies and no license-restricted font binaries in the archive.

## NOT verified here

- **Full npm install/build/typecheck/lint/tests**: sandbox has Node 22 and cannot reach the npm or Google Fonts registries; project requires Node 24.
- **Working Next.js screenshot, mobile layout and browser E2E**: browser navigation is restricted by managed environment policy. Any visual concept generated separately is an illustration, not a production screenshot.
- **Real hosting, production login, Supabase integration and Telegram webhook delivery** require proper deployment checks.

## Required pre-publication checklist

```powershell
node --version  # Node 24+
npm ci
npm run verify
npx playwright install chromium
npm run test:e2e
npm run test:hosted-demo
npm audit --omit=dev
```

Open the actual application at desktop 1440px, tablet 768px and mobile 390px/320px. Verify no horizontal overflow, successful selection of service/date/time, real booking submission in demo mode, keyboard focus, reduced-motion behavior, and administrative login. Confirm images are not required and local data remains fictional. A previous V5 audit cannot substitute for these V7 checks.
