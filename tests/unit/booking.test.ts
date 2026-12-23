import { describe, expect, it } from "vitest";
import {
  getAvailableSlots,
  normalizePhone,
  wallInstants,
  wallClock,
  overlaps,
  validDate,
} from "../../lib/booking";
import type { Business, Service, Staff, Booking } from "../../lib/types";
const business: Business = {
  id: "b",
  name: "Test",
  description: "",
  phone: "",
  address: "",
  timezone: "UTC",
  currency: "RUB",
  accentColor: "#111111",
  leadMinutes: 0,
  maxDays: 30,
  slotMinutes: 15,
  cancelHours: 2,
};
const service: Service = {
  id: "s",
  name: "Test",
  description: "",
  price: 100,
  duration: 45,
  buffer: 15,
  active: true,
  sortOrder: 0,
};
const staff: Staff = {
  id: "m",
  name: "Test",
  title: "",
  bio: "",
  active: true,
  serviceIds: ["s"],
  hours: [
    { weekday: 1, start: "09:00", end: "13:00" },
    { weekday: 1, start: "14:00", end: "17:00" },
  ],
  timeOff: [],
};
const date = "2030-01-07",
  now = Date.parse("2030-01-06T00:00:00Z");
const booking: Booking = {
  id: "a",
  serviceId: "s",
  staffId: "m",
  serviceName: "Test",
  staffName: "Test",
  customerName: "Client",
  phone: "+70000000000",
  note: "",
  date,
  time: "10:00",
  startsAt: `${date}T10:00:00Z`,
  endsAt: `${date}T10:45:00Z`,
  occupiedUntil: `${date}T11:00:00Z`,
  price: 100,
  status: "confirmed",
};
const times = (
  rows: Booking[] = [],
  member = staff,
  item = service,
  day = date,
  b = business,
) => getAvailableSlots(b, item, [member], rows, day, now).map((s) => s.time);
describe("booking scheduling", () => {
  it("allows adjacent ranges and blocks overlap", () => {
    expect(times([booking])).toContain("09:00");
    expect(times([booking])).toContain("11:00");
    expect(times([booking])).not.toContain("10:45");
    expect(times([booking])).not.toContain("09:15");
    expect(overlaps(1, 2, 2, 3)).toBe(false);
  });
  it("honors buffer and full visit within work hours", () => {
    expect(times()).toContain("12:00");
    expect(times()).not.toContain("12:15");
    expect(times()).not.toContain("13:00");
    expect(times()).toContain("16:00");
    expect(times()).not.toContain("16:15");
  });
  it("handles varying durations", () => {
    expect(times([], staff, { ...service, duration: 15, buffer: 0 })).toContain(
      "16:45",
    );
    expect(times([], staff, { ...service, duration: 120 })).not.toContain(
      "11:00",
    );
  });
  it("returns no slots on a day off", () =>
    expect(times([], staff, service, "2030-01-08")).toEqual([]));
  it("honors time off", () =>
    expect(
      times([], {
        ...staff,
        timeOff: [{ start: `${date}T14:00:00Z`, end: `${date}T15:00:00Z` }],
      }),
    ).not.toContain("14:00"));
  it("cancelled bookings release a slot", () =>
    expect(times([{ ...booking, status: "cancelled" }])).toContain("10:00"));
  it("honors activity and assignment", () => {
    expect(times([], { ...staff, active: false })).toEqual([]);
    expect(times([], { ...staff, serviceIds: [] })).toEqual([]);
  });
  it("honors lead time and horizon", () => {
    expect(
      getAvailableSlots(
        { ...business, leadMinutes: 120 },
        service,
        [staff],
        [],
        date,
        Date.parse(`${date}T09:00:00Z`),
      ).map((s) => s.time),
    ).not.toContain("10:45");
    expect(times([], staff, service, "2030-02-11")).toEqual([]);
  });
  it("produces correct UTC instants for IANA zones", () =>
    expect(
      getAvailableSlots(
        { ...business, timezone: "Asia/Yekaterinburg" },
        service,
        [staff],
        [],
        date,
        now,
      )[0].startsAt,
    ).toBe(`${date}T04:00:00.000Z`));
  it("rejects nonexistent DST time and resolves both repeated offsets", () => {
    expect(wallInstants("2026-03-29", "02:30", "Europe/Amsterdam")).toEqual([]);
    const ms = wallInstants("2026-10-25", "02:30", "Europe/Amsterdam");
    expect(ms).toHaveLength(2);
    expect(ms[1] - ms[0]).toBe(3600000);
    expect(wallClock(ms[0], "Europe/Amsterdam").time).toBe("02:30");
  });
  it("rejects invalid calendar dates", () =>
    expect(validDate("2030-02-31")).toBe(false));
  it("normalizes and validates telephone", () => {
    expect(normalizePhone("8 (999) 000-00-01")).toBe("+79990000001");
    expect(() => normalizePhone("abc")).toThrow();
  });
});
