import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { connectedMode, getPublicData, issueLocalSession, validLocalSession, revokeLocalSession } from "./data";
import { runtimeConfig } from "./runtime-config";

const localCookie = "bp_session";
export const connected = connectedMode;
export function equal(a: string, b: string) {
  const digest = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(digest(a), digest(b));
}
function secret() {
  const s = process.env.LOCAL_SESSION_SECRET || "";
  return s.length >= 32 ? s : null;
}
async function supabase() {
  const c = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw Error("Supabase Auth not configured");
  return createServerClient(url, key, {
    cookies: {
      getAll: () => c.getAll(),
      setAll: (values) => {
        try {
          for (const { name, value, options } of values)
            c.set(name, value, { ...options, httpOnly: true, sameSite: "lax", secure: runtimeConfig().appUrl.protocol === "https:" });
        } catch {
          /* Read-only Server Components refresh in the session route. */
        }
      },
    },
  });
}
async function permitted(userId: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = (process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY)!;
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { business } = await getPublicData();
  const { data, error } = await db
    .from("profiles")
    .select("role,business_id")
    .eq("user_id", userId)
    .maybeSingle();
  return !error && data?.role === "admin" && data.business_id === business.id;
}
export async function session(): Promise<{ email: string } | null> {
  if (connected()) {
    const sb = await supabase();
    const {
      data: { user },
      error,
    } = await sb.auth.getUser();
    if (error || !user || !(await permitted(user.id))) return null;
    return { email: user.email || "admin" };
  }
  const key = secret(),
    c = (await cookies()).get(localCookie)?.value;
  if (!key || !c) return null;
  if (!/^[A-Za-z0-9_-]{43}$/.test(c) || !validLocalSession(c + "." + key)) return null;
  return { email: process.env.LOCAL_ADMIN_EMAIL || "local@bookingpro.test" };
}
export async function login(email: string, password: string) {
  if (connected()) {
    const sb = await supabase();
    const { data, error } = await sb.auth.signInWithPassword({
      email,
      password,
    });
    if (error || !data.user) return false;
    if (!(await permitted(data.user.id))) {
      await sb.auth.signOut();
      return false;
    }
    return true;
  }
  const key = secret(),
    expectedEmail = process.env.LOCAL_ADMIN_EMAIL,
    expectedPassword = process.env.LOCAL_ADMIN_PASSWORD;
  if (
    !key ||
    !expectedEmail ||
    !expectedPassword ||
    expectedPassword.length < 12
  )
    return false;
  if (
    !equal(email.toLowerCase(), expectedEmail.toLowerCase()) ||
    !equal(password, expectedPassword)
  )
    return false;
  const token = randomBytes(32).toString("base64url");
  issueLocalSession(token + "." + key, Date.now() + 8 * 60 * 60 * 1000);
  (await cookies()).set(localCookie, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: runtimeConfig().appUrl.protocol === "https:",
    path: "/",
    maxAge: 8 * 60 * 60,
  });
  return true;
}
export async function logout() {
  if (connected()) await (await supabase()).auth.signOut();
  const jar = await cookies();
  const token = jar.get(localCookie)?.value;
  const key = secret();
  if (!connected() && token && key) revokeLocalSession(token + "." + key);
  jar.delete(localCookie);
}
