import { describe, it, expect } from 'vitest';
import { runtimeConfig } from '../../lib/runtime-config';
import { clientKey, sameOrigin } from '../../lib/request-security';

const hosted = { NODE_ENV: 'production', APP_URL: 'https://booking.example.test', BOOKINGPRO_MODE: 'local', BOOKINGPRO_PORTFOLIO_DEMO: '1', BOOKINGPRO_DB_FILE: '/app/data/demo.sqlite' };
const req = (headers: Record<string, string>) => new Request('http://127.0.0.1:3000/api/admin/login', { method: 'POST', headers });

describe('deployment configuration and origin trust', () => {
  it('fails closed for missing production URL, partial Supabase, insecure or ambiguous hosting', () => {
    expect(() => runtimeConfig({ NODE_ENV: 'production' })).toThrow();
    expect(() => runtimeConfig({ NEXT_PUBLIC_SUPABASE_URL: 'https://db.example.test' })).toThrow();
    expect(() => runtimeConfig({ BOOKINGPRO_MODE: 'supabase' })).toThrow();
    expect(() => runtimeConfig({ ...hosted, APP_URL: 'http://booking.example.test' })).toThrow();
    expect(() => runtimeConfig({ ...hosted, BOOKINGPRO_PORTFOLIO_DEMO: '0' })).toThrow();
    expect(() => runtimeConfig({ ...hosted, BOOKINGPRO_DB_FILE: ':memory:' })).toThrow();
    expect(() => runtimeConfig({ ...hosted, BOOKINGPRO_MODE: '' })).toThrow();
    expect(runtimeConfig(hosted).portfolioDemo).toBe(true);
    expect(runtimeConfig({ NODE_ENV: 'test' }).mode).toBe('local');
  });
  it('accepts a configured origin, not attacker-controlled forwarded host', () => {
    expect(sameOrigin(req({ origin: 'https://booking.example.test' }), hosted)).toBe(true);
    expect(sameOrigin(req({ origin: 'https://evil.example', 'x-forwarded-host': 'evil.example', 'x-forwarded-proto': 'https' }), hosted)).toBe(false);
    expect(sameOrigin(req({ origin: 'https://booking.example.test', 'sec-fetch-site': 'cross-site' }), hosted)).toBe(false);
    expect(sameOrigin(req({ origin: 'null' }), hosted)).toBe(false);
  });
  it('ignores forwarding headers unless explicitly configured for the overwriting proxy', () => {
    expect(clientKey(req({ 'x-forwarded-for': '203.0.113.1', 'x-real-ip': '203.0.113.2' }), {})).toBe('shared');
    expect(clientKey(req({ 'x-forwarded-for': '203.0.113.1', 'x-real-ip': '203.0.113.2' }), { BOOKINGPRO_TRUST_PROXY: '1' })).toBe('203.0.113.2');
    expect(clientKey(req({ 'x-real-ip': '203.0.113.2, 203.0.113.3' }), { BOOKINGPRO_TRUST_PROXY: '1' })).toBe('shared');
  });
});
