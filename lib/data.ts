import { runtimeConfig } from "./runtime-config";
import { DatabaseSync } from "node:sqlite";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import type {
  Business,
  Service,
  Staff,
  Booking,
  BookingInput,
  BookingResult,
  PublicData,
  AdminData,
  Slot,
  Customer,
  NotificationJob,
  NotificationType,
  BookingStatus,
} from "./types";
import {
  DataError,
  invalid,
  unavailable,
  normalizePhone,
  validDate,
  validTime,
  wallClock,
  plusDays,
  getAvailableSlots,
  overlaps,
  wallInstants,
} from "./booking";
export { DataError };
export type { NotificationJob };
const businessId = "10000000-0000-4000-8000-000000000001";
const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
const secret = () =>
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
export const connectedMode = () => runtimeConfig().mode === "supabase";
export const isConnected = connectedMode;
interface LinkToken {
  hash: string;
  bookingId: string;
  expiresAt: number;
  used: boolean;
}
interface Job {
  id: string;
  bookingId: string;
  chatId: string;
  type: NotificationType;
  dueAt: number;
  status: "pending" | "processing" | "sent" | "failed";
  attempts: number;
  claimedAt?: number;
  error?: string;
}
interface State {
  business: Business;
  services: Service[];
  staff: Staff[];
  links: LinkToken[];
  jobs: Job[];
  updates: number[];
  limits: Record<string, { count: number; until: number }>;
}
interface FullState extends State {
  bookings: Booking[];
}
function demoData(): State {
  const services: Service[] = [
    [
      "Мужская стрижка",
      "Классическая и современная форма с укладкой.",
      1200,
      45,
    ],
    ["Оформление бороды", "Чёткие контуры, выравнивание и уход.", 700, 30],
    ["Стрижка + борода", "Полный комплекс для аккуратного образа.", 1700, 75],
    ["Детская стрижка", "Комфортное и бережное обслуживание.", 900, 40],
    ["Камуфляж седины", "Естественное выравнивание оттенка волос.", 1000, 45],
  ].map(([name, description, price, duration], i) => ({
    id: `20000000-0000-4000-8000-00000000000${i + 1}`,
    name: String(name),
    description: String(description),
    price: Number(price),
    duration: Number(duration),
    buffer: 0,
    active: true,
    sortOrder: i,
  }));
  const people = [
    ["Александр Морозов", "Арт-директор", "Классические формы и точные фейды."],
    ["Дмитрий Волков", "Барбер", "Современные стрижки и оформление бороды."],
    ["Илья Соколов", "Барбер", "Индивидуальный подход и уход за волосами."],
  ];
  const staff: Staff[] = people.map(([name, title, bio], i) => ({
    id: `30000000-0000-4000-8000-00000000000${i + 1}`,
    name,
    title,
    bio,
    active: true,
    serviceIds: services.filter((_, k) => i !== 2 || k !== 4).map((s) => s.id),
    hours: [1, 2, 3, 4, 5, 6, 0]
      .filter((d) => d !== (i + 1) % 7)
      .flatMap((weekday) => [
        { weekday, start: "10:00", end: "13:00" },
        { weekday, start: "14:00", end: "20:00" },
      ]),
    timeOff: [],
    sortOrder: i,
  }));
  const business: Business = {
    id: businessId,
    name: "BookingPro",
    description: "Онлайн-запись к специалистам.",
    phone: "",
    address: "",
    timezone: "Asia/Yekaterinburg",
    currency: "RUB",
    accentColor: "#94513f",
    leadMinutes: 60,
    maxDays: 30,
    slotMinutes: 15,
    cancelHours: 2,
    remindersEnabled: true,
  };
  return {
    business,
    services,
    staff,
    links: [],
    jobs: [],
    updates: [],
    limits: {},
  };
}
let db: DatabaseSync | undefined;
function localDb(): DatabaseSync {
  if (db) return db;
  const file =
    process.env.BOOKINGPRO_DB_FILE ||
    join(process.cwd(), "data", "bookingpro.sqlite");
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
  db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=10000;
    CREATE TABLE IF NOT EXISTS local_sessions (token_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS bookings (id TEXT PRIMARY KEY, staff_id TEXT NOT NULL, starts_at INTEGER NOT NULL, occupied_until INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN ('confirmed','completed','cancelled','no-show')), payload TEXT NOT NULL, CHECK (occupied_until>starts_at));
    CREATE INDEX IF NOT EXISTS booking_staff_time ON bookings(staff_id,starts_at,status);
    CREATE TRIGGER IF NOT EXISTS bookings_no_overlap_insert BEFORE INSERT ON bookings WHEN NEW.status IN ('confirmed','completed') BEGIN SELECT RAISE(ABORT,'slot_overlap') WHERE EXISTS (SELECT 1 FROM bookings WHERE staff_id=NEW.staff_id AND status IN ('confirmed','completed') AND starts_at<NEW.occupied_until AND occupied_until>NEW.starts_at); END;
    CREATE TRIGGER IF NOT EXISTS bookings_no_overlap_update BEFORE UPDATE ON bookings WHEN NEW.status IN ('confirmed','completed') BEGIN SELECT RAISE(ABORT,'slot_overlap') WHERE EXISTS (SELECT 1 FROM bookings WHERE id<>NEW.id AND staff_id=NEW.staff_id AND status IN ('confirmed','completed') AND starts_at<NEW.occupied_until AND occupied_until>NEW.starts_at); END;`);
  const demo = demoData();
  const inserted = db
    .prepare("INSERT OR IGNORE INTO state(id,payload) VALUES(1,?)")
    .run(JSON.stringify(demo));
  if (
    Number(inserted.changes) > 0 &&
    process.env.BOOKINGPRO_DB_FILE !== ":memory:" &&
    process.env.BOOKINGPRO_EMPTY_DEMO !== "1"
  ) {
    const today = wallClock(Date.now(), demo.business.timezone).date;
    const clients = [
      "Артём К.",
      "Михаил С.",
      "Алексей П.",
      "Антон М.",
      "Матвей В.",
      "Максим Д.",
      "Сергей Т.",
      "Денис Р.",
      "Роман Е.",
      "Кирилл А.",
    ];
    for (let i = 0; i < clients.length; i++) {
      const date = plusDays(today, i - 4),
        service = demo.services[i % 5];
      const weekday = new Date(date + "T00:00:00Z").getUTCDay();
      const staff = demo.staff.filter(
        (m) =>
          m.serviceIds.includes(service.id) &&
          m.hours.some((h) => h.weekday === weekday),
      );
      const member = staff[i % staff.length];
      if (!member) continue;
      const time = i % 2 ? "15:00" : "10:30",
        starts = wallInstants(date, time, demo.business.timezone)[0];
      if (!Number.isFinite(starts)) continue;
      const booking: Booking = {
        id: randomUUID(),
        serviceId: service.id,
        staffId: member.id,
        serviceName: service.name,
        staffName: member.name,
        customerName: clients[i],
        phone: `+700000000${String(i + 1).padStart(2, "0")}`,
        note: "Тестовая запись",
        date,
        time,
        startsAt: new Date(starts).toISOString(),
        endsAt: new Date(starts + service.duration * 60000).toISOString(),
        occupiedUntil: new Date(
          starts + (service.duration + service.buffer) * 60000,
        ).toISOString(),
        price: service.price,
        status: starts < Date.now() ? "completed" : "confirmed",
        customerId: randomUUID(),
      };
      localSaveBooking(booking);
    }
  }
  return db;
}
function localRead(includeBookings = true): FullState {
  const database = localDb(),
    state = database.prepare("SELECT payload FROM state WHERE id=1").get() as {
      payload: string;
    };
  const bookings = includeBookings
    ? (
        database
          .prepare("SELECT payload FROM bookings ORDER BY starts_at DESC")
          .all() as { payload: string }[]
      ).map((r) => JSON.parse(r.payload) as Booking)
    : [];
  return { ...(JSON.parse(state.payload) as State), bookings };
}
function localWrite<T>(run: (state: FullState) => T, includeBookings = true): T {
  const database = localDb();
  database.exec("BEGIN IMMEDIATE");
  try {
    const state = localRead(includeBookings);
    const result = run(state);
    const { bookings, ...metadata } = state;
    void bookings;
    database
      .prepare("UPDATE state SET payload=? WHERE id=1")
      .run(JSON.stringify(metadata));
    database.exec("COMMIT");
    return result;
  } catch (error) {
    database.exec("ROLLBACK");
    if (error instanceof Error && error.message.includes("slot_overlap"))
      throw unavailable();
    throw error;
  }
}
function localSaveBooking(booking: Booking) {
  const database = localDb(),
    args = [
      booking.staffId,
      Date.parse(booking.startsAt),
      Date.parse(booking.occupiedUntil || booking.endsAt),
      booking.status,
      JSON.stringify(booking),
    ] as const;
  const updated = database
    .prepare(
      "UPDATE bookings SET staff_id=?,starts_at=?,occupied_until=?,status=?,payload=? WHERE id=?",
    )
    .run(...args, booking.id);
  if (Number(updated.changes) === 0)
    database
      .prepare(
        "INSERT INTO bookings(staff_id,starts_at,occupied_until,status,payload,id) VALUES(?,?,?,?,?,?)",
      )
      .run(...args, booking.id);
}
async function rpc<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const key = secret();
  if (!url() || !key)
    throw new DataError("NOT_CONFIGURED", "База данных не настроена", 503);
  const response = await fetch(`${url()}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      apikey: key,
      ...(key.startsWith("sb_secret_")
        ? {}
        : { Authorization: `Bearer ${key}` }),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    const error = (await response.json().catch(() => ({}))) as {
      code?: string;
      message?: string;
    };
    if (error.code === "23P01" || error.message === "slot_overlap")
      throw unavailable();
    if (error.message?.startsWith("validation:"))
      throw invalid(error.message.slice(11));
    if (error.message === "not_found")
      throw new DataError("NOT_FOUND", "Запись не найдена", 404);
    throw new DataError(
      "DATABASE_ERROR",
      "Операция с базой данных не выполнена",
      503,
    );
  }
  return (await response.json()) as T;
}
async function read(includeBookings = true): Promise<FullState> {
  if (connectedMode())
    return rpc<FullState>("bp_read", {
      p_business_id: process.env.BUSINESS_ID || businessId,
      p_include_bookings: includeBookings,
    });
  return localRead(includeBookings);
}
const remoteWrite = <T>(operation: string, payload: unknown) =>
  rpc<T>("bp_write", {
    p_business_id: process.env.BUSINESS_ID || businessId,
    p_operation: operation,
    p_payload: payload,
  });
function publicData(state: FullState): PublicData {
  const services = state.services
    .filter((s) => s.active)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const ids = new Set(services.map((s) => s.id));
  return {
    mode: connectedMode() && !runtimeConfig().portfolioDemo ? "connected" : "demo",
    business: state.business,
    services,
    staff: state.staff
      .filter((s) => s.active)
      .map((s) => ({
        ...s,
        serviceIds: s.serviceIds.filter((id) => ids.has(id)),
        timeOff: s.timeOff.map((t) => ({ start: t.start, end: t.end })),
      }))
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)),
  };
}
export async function getPublicData(): Promise<PublicData> {
  return publicData(await read(false));
}
export async function getAdminData(): Promise<AdminData> {
  const state = await read();
  const groups = new Map<string, Customer>();
  for (const booking of state.bookings) {
    const id = booking.customerId || booking.phone;
    let customer = groups.get(id);
    if (!customer) {
      customer = {
        id,
        name: booking.customerName,
        phone: booking.phone,
        bookingCount: 0,
        lastVisit: null,
        bookings: [],
      };
      groups.set(id, customer);
    }
    customer.bookings.push(booking);
    customer.bookingCount++;
    if (
      booking.status === "completed" &&
      (!customer.lastVisit || customer.lastVisit < booking.startsAt)
    )
      customer.lastVisit = booking.startsAt;
  }
  return {
    mode: connectedMode() && !runtimeConfig().portfolioDemo ? "connected" : "demo",
    business: state.business,
    services: state.services,
    staff: state.staff,
    bookings: state.bookings,
    customers: [...groups.values()],
  };
}
function slots(
  state: FullState,
  serviceId: string,
  staffId: string,
  date: string,
): Slot[] {
  if (!validDate(date)) throw invalid("Некорректная дата");
  const service = state.services.find((s) => s.id === serviceId && s.active);
  if (!service) throw invalid("Выберите доступную услугу");
  const staff = state.staff.filter(
    (s) => staffId === "any" || !staffId || s.id === staffId,
  );
  if (!staff.length) throw invalid("Выберите специалиста");
  return getAvailableSlots(
    state.business,
    service,
    staff,
    state.bookings,
    date,
  );
}
export async function availability(
  serviceId: string,
  staffId: string,
  date: string,
): Promise<Slot[]> {
  return slots(await read(), serviceId, staffId, date);
}
const hash = (token: string) =>
  createHash("sha256").update(token).digest("hex");
function inputRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw invalid("Некорректные данные");
  return value as Record<string, unknown>;
}
function str(
  value: unknown,
  label: string,
  max: number,
  required = true,
): string {
  if (
    typeof value !== "string" ||
    value.trim().length > max ||
    (required && !value.trim())
  )
    throw invalid(`Проверьте поле «${label}»`);
  return value.trim();
}
function num(
  value: unknown,
  label: string,
  min: number,
  max: number,
  whole = true,
): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < min ||
    value > max ||
    (whole && !Number.isInteger(value))
  )
    throw invalid(`Проверьте поле «${label}»`);
  return value;
}
function bool(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") throw invalid(`Проверьте поле «${label}»`);
  return value;
}
const statusSet = new Set<BookingStatus>([
  "confirmed",
  "completed",
  "cancelled",
  "no-show",
]);
function makeBooking(state: FullState, request: BookingInput): Booking {
  const input = inputRecord(request);
  if (
    Object.keys(input).some(
      (k) =>
        ![
          "serviceId",
          "staffId",
          "date",
          "time",
          "startsAt",
          "name",
          "phone",
          "note",
          "consent",
          "email",
        ].includes(k),
    )
  )
    throw invalid("Некорректные поля");
  const serviceId = str(input.serviceId, "Услуга", 64),
    staffId = str(input.staffId, "Специалист", 64),
    date = str(input.date, "Дата", 10),
    time = str(input.time, "Время", 5);
  if (input.consent !== true)
    throw invalid("Необходимо согласие на обработку данных");
  if (!validTime(time)) throw invalid("Некорректное время");
  const name = str(input.name, "Имя", 100),
    phone = normalizePhone(str(input.phone, "Телефон", 32)),
    note = str(input.note ?? "", "Комментарий", 500, false);
  const slot = slots(state, serviceId, staffId, date).find(
    (s) =>
      s.time === time && (!input.startsAt || s.startsAt === input.startsAt),
  );
  if (!slot) throw unavailable();
  const service = state.services.find((s) => s.id === serviceId)!;
  const startsAt = slot.startsAt;
  return {
    id: randomUUID(),
    serviceId,
    staffId: slot.staffId,
    serviceName: service.name,
    staffName: slot.staffName,
    customerName: name,
    phone,
    note,
    date,
    time,
    startsAt,
    endsAt: new Date(
      Date.parse(startsAt) + service.duration * 60000,
    ).toISOString(),
    occupiedUntil: new Date(
      Date.parse(startsAt) + (service.duration + service.buffer) * 60000,
    ).toISOString(),
    price: service.price,
    status: "confirmed",
    customerId:
      state.bookings.find((b) => b.phone === phone)?.customerId || randomUUID(),
  };
}
function addJob(
  state: FullState,
  booking: Booking,
  type: NotificationType,
  chatId: string,
  dueAt: number,
) {
  if (
    !chatId ||
    state.jobs.some((j) => j.bookingId === booking.id && j.type === type)
  )
    return;
  state.jobs.push({
    id: randomUUID(),
    bookingId: booking.id,
    chatId,
    type,
    dueAt,
    status: "pending",
    attempts: 0,
  });
}
function clientJobs(state: FullState, booking: Booking, chatId: string) {
  const now = Date.now();
  addJob(state, booking, "confirmation", chatId, now);
  if (state.business.remindersEnabled !== false) {
    for (const [type, interval] of [
      ["reminder24", 24],
      ["reminder2", 2],
    ] as const) {
      const due = Date.parse(booking.startsAt) - interval * 3600000;
      if (due > now) addJob(state, booking, type, chatId, due);
    }
  }
}
const adminChat = () => runtimeConfig().portfolioDemo ? "" :
  process.env.TELEGRAM_ADMIN_CHAT_ID || process.env.TELEGRAM_ADMIN_ID || "";
export async function createBooking(
  input: BookingInput,
): Promise<BookingResult> {
  const token = randomBytes(24).toString("base64url"),
    link: LinkToken = {
      hash: hash(token),
      bookingId: "",
      expiresAt: Date.now() + 86400000,
      used: false,
    };
  let booking: Booking;
  if (connectedMode()) {
    booking = makeBooking(await read(), input);
    link.bookingId = booking.id;
    booking = await remoteWrite<Booking>("create_booking", {
      booking,
      link,
      adminChat: adminChat(),
    });
  } else
    booking = localWrite((state) => {
      const b = makeBooking(state, input);
      link.bookingId = b.id;
      localSaveBooking(b);
      state.links.push(link);
      addJob(state, b, "admin_new", adminChat(), Date.now());
      return b;
    });
  return { booking, linkToken: token };
}
function serviceInput(value: unknown, state: FullState): Service {
  const input = inputRecord(value),
    id = typeof input.id === "string" && input.id ? input.id : randomUUID();
  if (input.id && !state.services.some((s) => s.id === id))
    throw new DataError("NOT_FOUND", "Услуга не найдена", 404);
  return {
    id,
    name: str(input.name, "Название", 100),
    description: str(input.description ?? "", "Описание", 1000, false),
    price: Math.round(num(input.price, "Цена", 0, 10000000, false) * 100) / 100,
    duration: num(input.duration, "Длительность", 5, 720),
    buffer: num(input.buffer ?? 0, "Буфер", 0, 240),
    active: bool(input.active ?? true, "Активность"),
    sortOrder: num(
      input.sortOrder ?? state.services.length,
      "Порядок",
      0,
      10000,
    ),
  };
}
export async function saveService(input: unknown): Promise<Service> {
  if (connectedMode())
    return remoteWrite<Service>(
      "save_service",
      serviceInput(input, await read()),
    );
  return localWrite((state) => {
    const value = serviceInput(input, state);
    state.services = state.services.filter((s) => s.id !== value.id);
    state.services.push(value);
    return value;
  });
}
function staffInput(value: unknown, state: FullState): Staff {
  const input = inputRecord(value),
    id = typeof input.id === "string" && input.id ? input.id : randomUUID(),
    old = state.staff.find((s) => s.id === id);
  if (input.id && !old)
    throw new DataError("NOT_FOUND", "Специалист не найден", 404);
  if (
    !Array.isArray(input.serviceIds) ||
    input.serviceIds.some(
      (s) =>
        typeof s !== "string" ||
        !state.services.some((service) => service.id === s),
    )
  )
    throw invalid("Проверьте назначенные услуги");
  if (!Array.isArray(input.hours) || input.hours.length > 56)
    throw invalid("Проверьте рабочие часы");
  const hours = input.hours.map((value: unknown) => {
    const h = inputRecord(value);
    const weekday = num(h.weekday, "День недели", 0, 6);
    const start = str(h.start, "Начало", 5),
      end = str(h.end, "Конец", 5);
    if (!validTime(start) || !validTime(end) || start >= end)
      throw invalid("Проверьте рабочие интервалы");
    return { weekday, start, end };
  });
  for (const h of hours)
    if (
      hours.some(
        (other) =>
          other !== h &&
          other.weekday === h.weekday &&
          h.start < other.end &&
          other.start < h.end,
      )
    )
      throw invalid("Рабочие интервалы пересекаются");
  const rawTimeOff = input.timeOff ?? old?.timeOff ?? [];
  if (!Array.isArray(rawTimeOff) || rawTimeOff.length > 200)
    throw invalid("Проверьте исключения");
  const timeOff = rawTimeOff.map((value: unknown) => {
    const t = inputRecord(value),
      start = Date.parse(str(t.start, "Начало", 64)),
      end = Date.parse(str(t.end, "Конец", 64));
    if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end)
      throw invalid("Некорректный период отсутствия");
    return {
      start: new Date(start).toISOString(),
      end: new Date(end).toISOString(),
      reason: str(t.reason ?? "", "Причина", 200, false),
    };
  });
  const result = {
    id,
    name: str(input.name, "Имя", 100),
    title: str(input.title ?? "", "Должность", 100, false),
    bio: str(input.bio ?? "", "Описание", 1000, false),
    active: bool(input.active ?? true, "Активность"),
    serviceIds: [...new Set(input.serviceIds as string[])],
    hours,
    timeOff,
    sortOrder: num(
      input.sortOrder ?? old?.sortOrder ?? state.staff.length,
      "Порядок",
      0,
      10000,
    ),
    avatarUrl: str(input.avatarUrl ?? "", "Фото", 500, false),
  };
  for (const b of state.bookings.filter(
    (b) =>
      b.staffId === id &&
      b.status === "confirmed" &&
      Date.parse(b.startsAt) > Date.now(),
  )) {
    const start = wallClock(Date.parse(b.startsAt), state.business.timezone),
      end = wallClock(
        Date.parse(b.occupiedUntil || b.endsAt),
        state.business.timezone,
      ),
      day = new Date(start.date + "T00:00:00Z").getUTCDay();
    if (
      !result.active ||
      !result.serviceIds.includes(b.serviceId) ||
      !result.hours.some(
        (h) =>
          h.weekday === day &&
          start.date === end.date &&
          start.time >= h.start &&
          end.time <= h.end,
      ) ||
      result.timeOff.some((t) =>
        overlaps(
          Date.parse(b.startsAt),
          Date.parse(b.occupiedUntil || b.endsAt),
          Date.parse(t.start),
          Date.parse(t.end),
        ),
      )
    )
      throw invalid(
        "Изменение конфликтует с будущими записями. Сначала перенесите или отмените их.",
      );
  }
  return result;
}
export async function saveStaff(input: unknown): Promise<Staff> {
  if (connectedMode())
    return remoteWrite<Staff>("save_staff", staffInput(input, await read()));
  return localWrite((state) => {
    const value = staffInput(input, state);
    state.staff = state.staff.filter((s) => s.id !== value.id);
    state.staff.push(value);
    return value;
  });
}
function settingInput(value: unknown, current: Business): Business {
  const input = { ...current, ...inputRecord(value) },
    timezone = str(input.timezone, "Часовой пояс", 80);
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
  } catch {
    throw invalid("Некорректный часовой пояс");
  }
  const currency = str(input.currency, "Валюта", 3).toUpperCase(),
    accentColor = str(input.accentColor, "Цвет", 7);
  if (!/^[A-Z]{3}$/.test(currency) || !/^#[0-9A-Fa-f]{6}$/.test(accentColor))
    throw invalid("Проверьте валюту и цвет");
  return {
    ...current,
    name: str(input.name, "Название", 100),
    description: str(input.description ?? "", "Описание", 1500, false),
    phone: str(input.phone ?? "", "Телефон", 50, false),
    address: str(input.address ?? "", "Адрес", 300, false),
    timezone,
    currency,
    accentColor,
    logoUrl: str(input.logoUrl ?? "", "Логотип", 500, false),
    leadMinutes: num(input.leadMinutes, "Минимальное время записи", 0, 10080),
    maxDays: num(input.maxDays, "Горизонт записи", 1, 365),
    slotMinutes: num(input.slotMinutes, "Шаг записи", 5, 120),
    cancelHours: num(input.cancelHours, "Правила отмены", 0, 720),
    remindersEnabled: bool(input.remindersEnabled ?? true, "Напоминания"),
  };
}
export async function saveSettings(input: unknown): Promise<Business> {
  if (connectedMode())
    return remoteWrite<Business>(
      "save_settings",
      settingInput(input, (await read()).business),
    );
  return localWrite((state) => {
    const value = settingInput(input, state.business);
    if (
      value.timezone !== state.business.timezone &&
      state.bookings.some(
        (b) => b.status === "confirmed" && Date.parse(b.startsAt) > Date.now(),
      )
    )
      throw invalid(
        "Сначала завершите или отмените будущие записи перед сменой часового пояса",
      );
    state.business = value;
    return value;
  });
}
function changedBooking(state: FullState, id: string, value: unknown): Booking {
  const booking = state.bookings.find((b) => b.id === id);
  if (!booking) throw new DataError("NOT_FOUND", "Запись не найдена", 404);
  const input = inputRecord(value);
  if ("status" in input) {
    if (!statusSet.has(input.status as BookingStatus))
      throw invalid("Некорректный статус");
    const status = input.status as BookingStatus;
    if (status === "confirmed" && booking.status !== "confirmed")
      throw invalid(
        "Восстановление отменённой записи недоступно; создайте новую.",
      );
    return { ...booking, status };
  }
  if (booking.status !== "confirmed")
    throw invalid("Перенести можно только подтверждённую запись");
  const date = str(input.date, "Дата", 10),
    time = str(input.time, "Время", 5),
    staffId = str(input.staffId ?? booking.staffId, "Специалист", 64);
  const duration =
      (Date.parse(booking.endsAt) - Date.parse(booking.startsAt)) / 60000,
    buffer =
      (Date.parse(booking.occupiedUntil || booking.endsAt) -
        Date.parse(booking.endsAt)) /
      60000;
  const service = state.services.find((s) => s.id === booking.serviceId);
  if (!service) throw invalid("Услуга недоступна");
  const slot = getAvailableSlots(
    state.business,
    { ...service, duration, buffer },
    state.staff.filter((s) => staffId === "any" || s.id === staffId),
    state.bookings.filter((b) => b.id !== id),
    date,
  ).find(
    (s) =>
      s.time === time && (!input.startsAt || s.startsAt === input.startsAt),
  );
  if (!slot) throw unavailable();
  return {
    ...booking,
    date,
    time,
    staffId: slot.staffId,
    staffName: slot.staffName,
    startsAt: slot.startsAt,
    endsAt: new Date(
      Date.parse(slot.startsAt) + duration * 60000,
    ).toISOString(),
    occupiedUntil: new Date(
      Date.parse(slot.startsAt) + (duration + buffer) * 60000,
    ).toISOString(),
  };
}
function applyChange(state: FullState, booking: Booking) {
  localSaveBooking(booking);
  if (booking.status !== "confirmed") {
    state.jobs = state.jobs.map((j) =>
      j.bookingId === booking.id &&
      j.status === "pending" &&
      (j.type === "reminder2" || j.type === "reminder24")
        ? { ...j, status: "failed", error: "booking closed" }
        : j,
    );
    if (booking.status === "cancelled") {
      addJob(state, booking, "admin_cancel", adminChat(), Date.now());
      addJob(
        state,
        booking,
        "cancellation",
        booking.telegramChatId || "",
        Date.now(),
      );
    }
  } else if (booking.telegramChatId) {
    state.jobs = state.jobs.filter(
      (j) =>
        j.bookingId !== booking.id ||
        (j.type !== "reminder2" && j.type !== "reminder24") ||
        j.status === "sent",
    );
    clientJobs(state, booking, booking.telegramChatId);
  }
  return booking;
}
export async function updateBooking(
  id: string,
  input: unknown,
): Promise<Booking> {
  if (connectedMode())
    return remoteWrite<Booking>("update_booking", {
      booking: changedBooking(await read(), id, input),
      adminChat: adminChat(),
    });
  return localWrite((state) =>
    applyChange(state, changedBooking(state, id, input)),
  );
}
export async function consumeLinkToken(
  token: string,
  chatId: string,
): Promise<Booking | null> {
  if (connectedMode())
    return remoteWrite<Booking | null>("consume_link", {
      hash: hash(token),
      chatId,
    });
  return localWrite((state) => {
    const link = state.links.find(
      (l) => l.hash === hash(token) && !l.used && l.expiresAt > Date.now(),
    );
    const booking = state.bookings.find((b) => b.id === link?.bookingId);
    if (
      !link ||
      !booking ||
      booking.status !== "confirmed" ||
      booking.telegramChatId
    )
      return null;
    link.used = true;
    booking.telegramChatId = chatId;
    localSaveBooking(booking);
    clientJobs(state, booking, chatId);
    return booking;
  });
}
export async function getTelegramBookings(chatId: string): Promise<Booking[]> {
  return (await read()).bookings.filter(
    (b) =>
      b.telegramChatId === chatId &&
      b.status === "confirmed" &&
      Date.parse(b.startsAt) > Date.now(),
  );
}
export async function cancelTelegramBooking(
  id: string,
  chatId: string,
): Promise<Booking> {
  const check = (state: FullState) => {
    const booking = state.bookings.find(
      (b) => b.id === id && b.telegramChatId === chatId,
    );
    if (!booking) throw new DataError("NOT_FOUND", "Запись не найдена", 404);
    if (
      booking.status !== "confirmed" ||
      Date.parse(booking.startsAt) <
        Date.now() + state.business.cancelHours * 3600000
    )
      throw invalid("Срок отмены записи истёк");
    return { ...booking, status: "cancelled" as const };
  };
  if (connectedMode())
    return remoteWrite<Booking>("telegram_cancel", {
      id,
      chatId,
      adminChat: adminChat(),
    });
  return localWrite((state) => applyChange(state, check(state)));
}
export async function claimTelegramUpdate(updateId: number): Promise<boolean> {
  if (connectedMode())
    return remoteWrite<boolean>("claim_update", { updateId });
  return localWrite((state) => {
    if (state.updates.includes(updateId)) return false;
    state.updates.push(updateId);
    return true;
  });
}
export async function claimNotificationJobs(): Promise<NotificationJob[]> {
  if (connectedMode()) return remoteWrite<NotificationJob[]>("claim_jobs", {});
  return localWrite((state) => {
    const now = Date.now(),
      result: NotificationJob[] = [];
    for (const job of state.jobs) {
      if (job.status === "processing" && (job.claimedAt || 0) < now - 600000)
        job.status = job.attempts >= 4 ? "failed" : "pending";
      if (job.status !== "pending" || job.dueAt > now || result.length >= 50)
        continue;
      const booking = state.bookings.find((b) => b.id === job.bookingId);
      if (!booking) {
        job.status = "failed";
        continue;
      }
      if (
        (job.type === "reminder24" || job.type === "reminder2") &&
        (booking.status !== "confirmed" ||
          Date.parse(booking.startsAt) <= now ||
          state.business.remindersEnabled === false)
      ) {
        job.status = "failed";
        continue;
      }
      job.status = "processing";
      job.attempts++;
      job.claimedAt = now;
      result.push({ id: job.id, booking, chatId: job.chatId, type: job.type });
    }
    return result;
  });
}
export async function finishNotificationJob(
  id: string,
  error?: string,
): Promise<void> {
  if (connectedMode()) {
    await remoteWrite("finish_job", {
      id,
      error: error?.slice(0, 200) || null,
    });
    return;
  }
  localWrite((state) => {
    const job = state.jobs.find(
      (j) => j.id === id && j.status === "processing",
    );
    if (!job) return;
    job.status = error ? (job.attempts >= 4 ? "failed" : "pending") : "sent";
    job.error = error?.slice(0, 200);
    if (error) job.dueAt = Date.now() + Math.min(60, 2 ** job.attempts) * 60000;
  });
}
export async function rateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<boolean> {
  const safe = hash(key);
  if (connectedMode())
    return remoteWrite<boolean>("rate_limit", {
      key: safe,
      limit,
      windowSeconds,
    });
  return localWrite((state) => {
    const now = Date.now();
    for (const [id, value] of Object.entries(state.limits))
      if (value.until <= now) delete state.limits[id];
    const entry = state.limits[safe] || {
      count: 0,
      until: now + windowSeconds * 1000,
    };
    entry.count++;
    state.limits[safe] = entry;
    return entry.count <= limit;
  }, false);
}

// Local sessions are revocable server-side; only a hash is persisted.
export function issueLocalSession(token: string, expiry: number) {
  const database = localDb();
  database.prepare("DELETE FROM local_sessions WHERE expires_at <= ?").run(Date.now());
  database.prepare("INSERT INTO local_sessions(token_hash,expires_at) VALUES(?,?)").run(hash(token), expiry);
}
export function validLocalSession(token: string) {
  return Boolean(localDb().prepare("SELECT 1 FROM local_sessions WHERE token_hash=? AND expires_at>? ").get(hash(token), Date.now()));
}
export function revokeLocalSession(token: string) {
  localDb().prepare("DELETE FROM local_sessions WHERE token_hash=?").run(hash(token));
}
