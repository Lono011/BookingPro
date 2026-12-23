import { runtimeConfig } from '../lib/runtime-config.ts';
try {
  const config = runtimeConfig({ ...process.env, NODE_ENV: "production" });
  if (config.mode === 'local' && !config.loopback && (!process.env.LOCAL_ADMIN_EMAIL || (process.env.LOCAL_ADMIN_PASSWORD || '').length < 16 || (process.env.LOCAL_SESSION_SECRET || '').length < 32)) {
    throw Error('Public demo requires a private admin email, password (16+ characters) and session secret (32+ characters).');
  }
  console.log(`BookingPro runtime: ${config.mode}${config.portfolioDemo ? ' / portfolio demo' : ''}`);
} catch (error) {
  console.error('BookingPro configuration:', error.message);
  process.exitCode = 1;
}
