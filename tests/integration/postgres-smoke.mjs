/** Optional isolated PostgreSQL WASM test. See docs/DATABASE_TESTS.md. */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
const require = createRequire(
  resolve(
    process.env.PGLITE_DIR || fileURLToPath(new URL("../..", import.meta.url)),
    "package.json",
  ),
);
const { PGlite } = require("@electric-sql/pglite");
const { btree_gist } = require("@electric-sql/pglite/contrib/btree_gist");
const db = new PGlite({ extensions: { btree_gist } });
await db.waitReady;
const root = new URL("../..", import.meta.url);
const business = "10000000-0000-4000-8000-000000000001";
const operation = async (op, payload) => {
  const r = await db.query("select public.bp_write($1,$2,$3) as value", [
    business,
    op,
    payload,
  ]);
  return r.rows[0].value;
};
let checks = 0;
function pass(name) {
  checks++;
  console.log("PASS", name);
}
try {
  // Minimal Supabase role and auth stubs; no connection to a hosted account.
  await db.exec(
    `create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$select null::uuid$$;`,
  );
  await db.exec(
    readFileSync(
      new URL("supabase/migrations/202612230001_bookingpro.sql", root),
      "utf8",
    ),
  );
  await db.exec(readFileSync(new URL("supabase/migrations/202612230002_default_accent.sql", root), "utf8"));
  pass("Migration applies with btree_gist");
  await db.exec(readFileSync(new URL("supabase/seed.sql", root), "utf8"));
  pass("Seed applies");
  const data = (
    await db.query("select public.bp_read($1) as value", [business])
  ).rows[0].value;
  assert.equal(data.services.length, 5);
  assert.equal(data.staff.length, 3);
  pass("Catalog seed");
  await db.exec("set role anon");
  try {
    await assert.rejects(
      db.exec("select * from public.customers"),
      /permission denied/i,
    );
    await assert.rejects(
      db.query("select public.bp_read($1)", [business]),
      /permission denied/i,
    );
  } finally {
    await db.exec("reset role");
  }
  pass("Anonymous users cannot read customers or invoke privileged RPC");
  await db.exec("set role authenticated");
  try {
    await assert.rejects(
      db.exec("select * from public.bookings"),
      /permission denied/i,
    );
    await assert.rejects(
      db.query("select public.bp_write($1,$2,$3)", [
        business,
        "rate_limit",
        { key: "test", limit: 1, windowSeconds: 60 },
      ]),
      /permission denied/i,
    );
  } finally {
    await db.exec("reset role");
  }
  pass(
    "Authenticated users cannot enumerate private records or invoke privileged writes",
  );
  await db.exec("set role service_role");
  const start = (
    await db.query(
      `select ((((now() at time zone 'Asia/Yekaterinburg')::date+1)::text||' 10:00 Asia/Yekaterinburg')::timestamptz) as starts`,
    )
  ).rows[0].starts;
  const day = (
    await db.query(
      `select extract(dow from (now() at time zone 'Asia/Yekaterinburg')::date+1)::int as num`,
    )
  ).rows[0].num;
  const st = data.staff.find((s) => s.hours.some((h) => h.weekday === day));
  const s = data.services[0];
  assert(st);
  const payload = {
    booking: {
      id: "40000000-0000-4000-8000-000000000001",
      serviceId: s.id,
      staffId: st.id,
      startsAt: start,
      customerId: "50000000-0000-4000-8000-000000000001",
      customerName: "Test",
      phone: "+70000000000",
      note: "test",
    },
    link: { hash: "testhash", expiresAt: Date.now() + 86400000 },
    adminChat: "123",
  };
  let booking = await operation("create_booking", payload);
  assert.equal(booking.id, payload.booking.id);
  assert.equal(booking.price, s.price);
  pass("Atomic booking creation and price snapshot");
  const publicOnly = (
    await db.query("select public.bp_read($1,false) as value", [business])
  ).rows[0].value;
  assert.deepEqual(publicOnly.bookings, []);
  pass("Catalog-only query does not load bookings");
  await assert.rejects(
    operation("create_booking", {
      ...payload,
      booking: {
        ...payload.booking,
        id: "40000000-0000-4000-8000-000000000002",
      },
    }),
    /slot_overlap/,
  );
  pass("RPC rejects overlapping booking");
  await assert.rejects(
    db.exec(
      `insert into public.bookings(id,business_id,customer_id,service_id,staff_id,starts_at,ends_at,occupied_until,status,price_snapshot,service_name_snapshot,staff_name_snapshot,customer_name_snapshot) select '40000000-0000-4000-8000-000000000099',business_id,customer_id,service_id,staff_id,starts_at,ends_at,occupied_until,status,price_snapshot,service_name_snapshot,staff_name_snapshot,customer_name_snapshot from public.bookings where id='40000000-0000-4000-8000-000000000001'`,
    ),
    /exclusion constraint/i,
  );
  pass(
    "Database exclusion prevents overlap even without application and RPC checks",
  );
  assert(await operation("consume_link", { hash: "testhash", chatId: "321" }));
  assert.equal(
    await operation("consume_link", { hash: "testhash", chatId: "999" }),
    null,
  );
  pass("One-time Telegram binding");
  await assert.rejects(
    operation("telegram_cancel", {
      id: booking.id,
      chatId: "999",
      adminChat: "123",
    }),
    /not_found/,
  );
  pass("Another Telegram chat cannot cancel this booking");
  const jobs = await operation("claim_jobs", {});
  assert.equal(jobs.length >= 2, true);
  assert.equal((await operation("claim_jobs", {})).length, 0);
  for (const j of jobs)
    await operation("finish_job", { id: j.id, error: null });
  pass("Notification jobs are claimed once while processing");
  assert.equal(await operation("claim_update", { updateId: 1 }), true);
  assert.equal(await operation("claim_update", { updateId: 1 }), false);
  pass("Webhook replay rejected");
  assert.equal(
    await operation("rate_limit", { key: "test", limit: 1, windowSeconds: 60 }),
    true,
  );
  assert.equal(
    await operation("rate_limit", { key: "test", limit: 1, windowSeconds: 60 }),
    false,
  );
  pass("Persistent rate limiting");
  await assert.rejects(
    operation("save_staff", { ...st, active: false }),
    /конфликтует/,
  );
  pass("Schedule mutation cannot invalidate a future booking");
  booking = await operation("update_booking", {
    booking: { ...booking, status: "cancelled" },
    adminChat: "123",
  });
  assert.equal(booking.status, "cancelled");
  assert(
    await operation("create_booking", {
      ...payload,
      booking: {
        ...payload.booking,
        id: "40000000-0000-4000-8000-000000000003",
      },
      link: { ...payload.link, hash: "newhash" },
    }),
  );
  pass("Cancellation releases occupied interval");
  console.log(`All ${checks} PostgreSQL smoke checks passed.`);
} finally {
  await db.close();
}
