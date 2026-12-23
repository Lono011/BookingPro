import { isIP } from 'node:net';
import { runtimeConfig } from './runtime-config';

/** Only opt in behind a reverse proxy that overwrites X-Real-IP. */
export function clientKey(request: Request, env: Record<string, string | undefined> = process.env) {
  if (env.BOOKINGPRO_TRUST_PROXY !== '1') return 'shared';
  const candidate = request.headers.get('x-real-ip')?.trim() || '';
  return isIP(candidate) ? candidate : 'shared';
}
export function sameOrigin(request: Request, env: Record<string, string | undefined> = process.env) {
  if (request.headers.get('sec-fetch-site') === 'cross-site') return false;
  const origin = request.headers.get('origin');
  // Non-browser JSON clients are supported; cross-origin browsers cannot send JSON without preflight.
  if (!origin) return true;
  try {
    const config = runtimeConfig(env);
    // In deployed mode only the configured canonical origin is trusted, never forwarded Host.
    if (origin === config.appUrl.origin) return true;
    if (config.loopback) {
      const target = new URL(request.url);
      return ['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) && origin === target.origin;
    }
    return false;
  } catch { return false; }
}
