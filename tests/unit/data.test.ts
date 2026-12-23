import { beforeAll, describe, expect, it, vi } from "vitest";
import { plusDays, wallClock } from "../../lib/booking";
import type { BookingResult } from "../../lib/types";
vi.stubEnv("BOOKINGPRO_DB_FILE", ":memory:");
vi.stubEnv("SUPABASE_SECRET_KEY", "");
vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
const data = await import("../../lib/data");
let serviceId: string,
  staffId: string,
  date: string,
  time: string,
  startsAt: string,
  created: BookingResult;
beforeAll(async () => {
  const p = await data.getPublicData();
  serviceId = p.services[0].id;
  staffId = p.staff[0].id;
  const today = wallClock(Date.now(), p.business.timezone).date;
  for (let i = 1; i < 8; i++) {
    date = plusDays(today, i);
    const slots = await data.availability(serviceId, staffId, date);
    if (slots.length) {
      time = slots[0].time;
      startsAt = slots[0].startsAt;
      break;
    }
  }
});
describe("persisted transactional SQLite data", () => {
  it("prevents concurrent double booking and releases cancelled slot", async () => {
    const input = {
      serviceId,
      staffId,
      date,
      time,
      startsAt,
      name: "Test Client",
      phone: "+70000000003",
      consent: true as const,
    };
    const attempts = await Promise.allSettled([
      data.createBooking(input),
      data.createBooking(input),
    ]);
    expect(attempts.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    const result = attempts.find((x) => x.status === "fulfilled");
    if (!result || result.status !== "fulfilled")
      throw new Error("Booking not created");
    created = result.value;
    expect(
      (await data.getAdminData()).bookings.some(
        (b) => b.id === created.booking.id,
      ),
    ).toBe(true);
    expect(
      (await data.availability(serviceId, staffId, date)).some(
        (s) => s.startsAt === startsAt,
      ),
    ).toBe(false);
    await data.updateBooking(created.booking.id, { status: "cancelled" });
    expect(
      (await data.availability(serviceId, staffId, date)).some(
        (s) => s.startsAt === startsAt,
      ),
    ).toBe(true);
  });
  it("validates consent and invalid staff IDs", async () => {
    await expect(
      data.createBooking({
        serviceId,
        staffId,
        date,
        time,
        name: "Test",
        phone: "+70000000004",
        consent: false as unknown as true,
      }),
    ).rejects.toThrow();
    await expect(data.availability(serviceId, "bad", date)).rejects.toThrow();
  });
  it("allows administrative service create, edit and deactivate", async () => {
    const service = await data.saveService({
      name: "New Service",
      description: "",
      price: 150,
      duration: 30,
      buffer: 5,
      active: true,
      sortOrder: 100,
    });
    expect(
      (await data.getPublicData()).services.some((s) => s.id === service.id),
    ).toBe(true);
    await data.saveService({ ...service, active: false });
    expect(
      (await data.getPublicData()).services.some((s) => s.id === service.id),
    ).toBe(false);
    expect(
      (await data.getAdminData()).services.some((s) => s.id === service.id),
    ).toBe(true);
  });
  it("blocks replay and enforces persisted rate limits", async () => {
    expect(await data.claimTelegramUpdate(1000)).toBe(true);
    expect(await data.claimTelegramUpdate(1000)).toBe(false);
    expect(await data.rateLimit("test", 1, 30)).toBe(true);
    expect(await data.rateLimit("test", 1, 30)).toBe(false);
  });
  it("binds a one-time Telegram token only to its booking", async () => {
    const result = await data.createBooking({
      serviceId,
      staffId,
      date,
      time,
      name: "Test",
      phone: "+70000000004",
      consent: true,
    });
    expect(result.linkToken).toBeTruthy();
    expect(
      await data.consumeLinkToken(result.linkToken!, "1000"),
    ).not.toBeNull();
    expect(await data.consumeLinkToken(result.linkToken!, "2000")).toBeNull();
    expect((await data.getTelegramBookings("1000")).map((b) => b.id)).toContain(
      result.booking.id,
    );
    expect(await data.getTelegramBookings("2000")).toEqual([]);
    const first = await data.claimNotificationJobs();
    expect(first.some((j) => j.type === "confirmation")).toBe(true);
    expect(await data.claimNotificationJobs()).toEqual([]);
  });
});
