/** Runtime policy shared by all data and auth paths. Never silently fall back to SQLite. */
export class ConfigError extends Error {
  readonly code = "NOT_CONFIGURED";
  readonly status = 503;
  constructor(message: string) { super(message); }
}
export function runtimeConfig(env: Record<string, string | undefined> = process.env) {
  const mode = env.BOOKINGPRO_MODE || (env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? "supabase" : "local");
  if (mode !== "local" && mode !== "supabase") throw new ConfigError("Неверный режим базы данных");
  const rawUrl = env.APP_URL || env.NEXT_PUBLIC_APP_URL || (env.NODE_ENV === "production" ? "" : "http://localhost:3000");
  let appUrl: URL;
  try { appUrl = new URL(rawUrl); } catch { throw new ConfigError("Укажите APP_URL"); }
  if (!['http:', 'https:'].includes(appUrl.protocol) || appUrl.username || appUrl.password || appUrl.pathname !== '/' || appUrl.search || appUrl.hash) throw new ConfigError("Некорректный APP_URL");
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(appUrl.hostname);
  const portfolioDemo = env.BOOKINGPRO_PORTFOLIO_DEMO === '1';
  if (!loopback && !env.BOOKINGPRO_MODE) throw new ConfigError("Укажите BOOKINGPRO_MODE для публичного сайта");
  if (!loopback && appUrl.protocol !== 'https:') throw new ConfigError("Для публичного сайта требуется HTTPS");
  if (mode === 'supabase') {
    const dbUrl = env.NEXT_PUBLIC_SUPABASE_URL;
    if (!dbUrl || !(env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY) || !(env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY)) throw new ConfigError("Supabase настроен не полностью");
    const authKey = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (authKey?.startsWith('sb_secret_') || authKey === (env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY)) throw new ConfigError("Секретный ключ нельзя использовать как publishable key");
    try { const db = new URL(dbUrl); if (!['http:', 'https:'].includes(db.protocol) || (db.protocol !== 'https:' && !loopback) || db.username || db.password || db.search || db.hash) throw Error(); } catch { throw new ConfigError("Некорректный URL Supabase"); }
    if (!loopback && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(env.BUSINESS_ID || "")) throw new ConfigError("Укажите BUSINESS_ID");
  } else {
    if (env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY) throw new ConfigError("Удалите настройки Supabase для локального режима");
    if (!loopback && !portfolioDemo) throw new ConfigError("SQLite доступен публично только в демонстрационном режиме");
    if (!loopback && (!env.BOOKINGPRO_DB_FILE || env.BOOKINGPRO_DB_FILE === ':memory:')) throw new ConfigError("Укажите постоянный путь к SQLite");
  }
  return { mode, appUrl, loopback, portfolioDemo } as const;
}
