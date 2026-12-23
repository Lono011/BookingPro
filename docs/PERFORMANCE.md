# Performance measurements

Measured on 2026-12-23 in the Linux development workspace, **not** on the user's Ryzen 5 7430U laptop. One synthetic demonstration run; numbers are not performance guarantees.

| Check | Result |
|---|---:|
| Initial dependency installation (npm install) | 56 s |
| Production build after source formatting | 26.6 s |
| Subsequent production build with existing cache | 15.9 s |
| Cold server start to first successful catalog response | 1.34 s |
| Admin data API, 750 synthetic persisted bookings | 109 ms |
| Bookings screen navigation until first 12 records visible | 600 ms |
| Next page of bookings | 138 ms |
| Search/filter until matching row visible | 46 ms |
| Five browser/API E2E tests | 20.8 s |

The benchmark uses a disposable SQLite database with 750 fictional records and a separate local administrator. The table displays 12 records per page; this implementation currently loads the dataset into the browser and paginates locally. Remote database pagination and high-load testing should be added before large deployments.

## Reproduce

After `npm run build` and `npx playwright install chromium`, run:

```bash
node scripts/benchmark-data.mjs
```

For system Chromium set CHROMIUM_PATH. The script starts a local isolated server, measures actual API/UI actions, then removes the disposable database. Do not set BENCHMARK_PORT to a port used by another app.

Run `scripts/benchmark.ps1` on Windows for actual laptop build results. Peak process memory, production network latency, and Lighthouse were not measured.
