import type { Business, Booking, Service, Staff, Slot } from "./types";

export class DataError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
  ) {
    super(message);
    this.name = "DataError";
  }
}
export const invalid = (message: string) =>
  new DataError("VALIDATION", message);
export const unavailable = () =>
  new DataError(
    "SLOT_UNAVAILABLE",
    "Это время только что заняли. Пожалуйста, выберите другое.",
    409,
  );
export const validDate = (date: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(date) &&
  Number.isFinite(Date.parse(date)) &&
  new Date(date).toISOString().slice(0, 10) === date;
export const validTime = (time: string) =>
  /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
export const minOf = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export const plusDays = (date: string, n: number) =>
  new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10);
export const normalizePhone = (phone: string) => {
  if (!/^[\d+()\s.-]+$/.test(phone) || phone.length > 32)
    throw invalid("Укажите корректный номер телефона");
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 11 && digits[0] === "8") digits = "7" + digits.slice(1);
  if (digits.length < 7 || digits.length > 15)
    throw invalid("Укажите корректный номер телефона");
  return "+" + digits;
};
const formatterCache = new Map<string, Intl.DateTimeFormat>();
export function wallClock(
  ms: number,
  zone: string,
): { date: string; time: string } {
  let formatter = formatterCache.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    formatterCache.set(zone, formatter);
  }
  const parts = Object.fromEntries(
    formatter.formatToParts(ms).map((p) => [p.type, p.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}
/** Get every UTC instant matching a local wall-clock minute, including both offsets on DST fall-back. */
export function wallInstants(
  date: string,
  time: string,
  zone: string,
): number[] {
  const utc = Date.parse(`${date}T${time}:00Z`);
  if (!Number.isFinite(utc)) return [];
  const offsets = new Set<number>();
  for (const delta of [-36, -12, 0, 12, 36]) {
    const sample = utc + delta * 3600000,
      local = wallClock(sample, zone);
    offsets.add(Date.parse(`${local.date}T${local.time}:00Z`) - sample);
  }
  return [...offsets]
    .map((offset) => utc - offset)
    .filter((ms) => {
      const w = wallClock(ms, zone);
      return w.date === date && w.time === time;
    })
    .sort((a, b) => a - b);
}
export const overlaps = (
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
) => aStart < bEnd && bStart < aEnd;
export function getAvailableSlots(
  business: Business,
  service: Service,
  staff: Staff[],
  bookings: Booking[],
  date: string,
  now = Date.now(),
): Slot[] {
  if (!validDate(date) || !service.active) return [];
  const today = wallClock(now, business.timezone).date;
  if (date < today || date > plusDays(today, business.maxDays)) return [];
  const weekday = new Date(date + "T00:00:00Z").getUTCDay();
  const result: Slot[] = [];
  for (const member of staff) {
    if (!member.active || !member.serviceIds.includes(service.id)) continue;
    const seen = new Set<string>();
    const busy = bookings.filter(
      (b) =>
        b.staffId === member.id &&
        b.status !== "cancelled" &&
        b.status !== "no-show",
    );
    for (const hour of member.hours.filter((h) => h.weekday === weekday)) {
      const startMinute = minOf(hour.start),
        endMinute = minOf(hour.end);
      if (endMinute <= startMinute || business.slotMinutes < 1) continue;
      for (
        let minute = startMinute;
        minute < endMinute;
        minute += business.slotMinutes
      ) {
        const time = `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
        for (const starts of wallInstants(date, time, business.timezone)) {
          const occupied = starts + (service.duration + service.buffer) * 60000;
          const end = wallClock(occupied, business.timezone);
          if (
            end.date !== date ||
            minOf(end.time) > endMinute ||
            minOf(end.time) < startMinute ||
            starts < now + business.leadMinutes * 60000
          )
            continue;
          // If the local civil clock jumps during the appointment, verify every occupied minute.
          if (minOf(end.time) - minute !== service.duration + service.buffer) {
            let inside = true;
            for (let t = starts; t < occupied; t += 60000) {
              const local = wallClock(t, business.timezone);
              if (
                local.date !== date ||
                minOf(local.time) < startMinute ||
                minOf(local.time) >= endMinute
              ) {
                inside = false;
                break;
              }
            }
            if (!inside) continue;
          }
          if (
            member.timeOff.some((t) =>
              overlaps(
                starts,
                occupied,
                Date.parse(t.start),
                Date.parse(t.end),
              ),
            )
          )
            continue;
          if (
            busy.some((b) =>
              overlaps(
                starts,
                occupied,
                Date.parse(b.startsAt),
                Date.parse(b.occupiedUntil || b.endsAt),
              ),
            )
          )
            continue;
          // Public UI uses wall-clock time; on repeated DST minutes prefer earliest available instant.
          if (seen.has(time)) continue;
          seen.add(time);
          result.push({
            time,
            staffId: member.id,
            staffName: member.name,
            startsAt: new Date(starts).toISOString(),
          });
        }
      }
    }
  }
  return result.sort(
    (a, b) =>
      a.time.localeCompare(b.time) || a.staffName.localeCompare(b.staffName),
  );
}
