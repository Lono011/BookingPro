import { z } from "zod";
const id = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/);
const date = z.iso.date();
const timestamp = z.iso.datetime({ offset: true });
const optionalUrl = z
  .string()
  .max(500)
  .refine((v) => v === "" || /^https:\/\//i.test(v), "Требуется HTTPS URL")
  .optional();
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
export const bookingSchema = z
  .object({
    serviceId: id,
    staffId: id,
    date,
    time,
    name: z.string().trim().min(2).max(100),
    phone: z
      .string()
      .trim()
      .min(7)
      .max(32)
      .regex(/^[+\d\s().-]+$/)
      .refine(
        (v) =>
          v.replace(/\D/g, "").length >= 7 && v.replace(/\D/g, "").length <= 15,
        "Некорректный телефон",
      ),
    note: z.string().trim().max(500).optional(),
    startsAt: timestamp.optional(),
    consent: z.literal(true),
  })
  .strict();
export const availabilitySchema = z.object({
  serviceId: id,
  staffId: id.default("any"),
  date,
});
export const loginSchema = z
  .object({ email: z.email().max(254), password: z.string().min(1).max(256) })
  .strict();
export const serviceSchema = z
  .object({
    id: id.optional(),
    name: z.string().trim().min(2).max(100),
    description: z.string().max(1000),
    price: z.number().finite().min(0).max(10000000),
    duration: z.number().int().min(5).max(720),
    buffer: z.number().int().min(0).max(240),
    active: z.boolean(),
    sortOrder: z.number().int().min(0).max(10000),
  })
  .strict();
export const staffSchema = z
  .object({
    id: id.optional(),
    name: z.string().trim().min(2).max(100),
    title: z.string().max(100),
    bio: z.string().max(1000),
    active: z.boolean(),
    avatarUrl: optionalUrl,
    sortOrder: z.number().int().min(0).max(10000).optional(),
    serviceIds: z.array(id).max(100),
    hours: z
      .array(
        z
          .object({
            weekday: z.number().int().min(0).max(6),
            start: time,
            end: time,
          })
          .refine((v) => v.start < v.end, "Некорректный интервал"),
      )
      .max(50),
    timeOff: z
      .array(
        z
          .object({
            start: z.iso.datetime({ offset: true }),
            end: z.iso.datetime({ offset: true }),
            reason: z.string().max(200).optional(),
          })
          .refine(
            (v) => Date.parse(v.start) < Date.parse(v.end),
            "Некорректный период",
          ),
      )
      .max(100),
  })
  .strict();
export const settingsSchema = z
  .object({
    id: id.optional(),
    name: z.string().trim().min(2).max(100),
    description: z.string().max(1500),
    phone: z.string().max(50),
    address: z.string().max(300),
    timezone: z
      .string()
      .max(64)
      .refine((v) => {
        try {
          new Intl.DateTimeFormat("en", { timeZone: v });
          return true;
        } catch {
          return false;
        }
      }),
    currency: z.string().regex(/^[A-Z]{3}$/),
    accentColor: z.string().regex(/^#[\da-fA-F]{6}$/),
    leadMinutes: z.number().int().min(0).max(10080),
    maxDays: z.number().int().min(1).max(365),
    slotMinutes: z.number().int().min(5).max(120),
    cancelHours: z.number().int().min(0).max(720),
    logoUrl: optionalUrl,
    remindersEnabled: z.boolean().optional(),
  })
  .strict();
export const patchSchema = z
  .object({
    id,
    status: z
      .enum(["confirmed", "completed", "cancelled", "no-show"])
      .optional(),
    date: date.optional(),
    time: time.optional(),
    staffId: id.optional(),
    startsAt: timestamp.optional(),
  })
  .strict();
