"use client";
import type { Business, Service, Staff, Slot, Booking } from "@/lib/types";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  UsersRound,
  UserRound,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SafeImage from "./SafeImage";
import { dateLabel, initials, money, shiftDay, todayInZone } from "./utils";

type Initial = {
  serviceId?: string;
  staffId?: string;
  date?: string;
  time?: string;
};
type Availability = Record<string, Slot[] | null>;
export type SafeConfirmation = Pick<
  Booking,
  | "id"
  | "serviceName"
  | "staffName"
  | "date"
  | "time"
  | "price"
  | "startsAt"
  | "endsAt"
> & {
  currency: string;
  telegramUrl?: string;
  cancelHours: number;
  phone?: string;
};
export const confirmationKey = "bookingpro:confirmation";

export default function BookingFlow({
  business,
  services,
  staff,
  initial,
  portfolioDemo = false,
}: {
  portfolioDemo?: boolean;
  business: Business;
  services: Service[];
  staff: Staff[];
  initial: Initial;
}) {
  const router = useRouter();
  const today = todayInZone(business.timezone);
  const maxDate = shiftDay(today, business.maxDays);
  const initialService = services.find(
    (s) => s.id === initial.serviceId && s.active,
  );
  const initialStaff = staff.find(
    (s) =>
      s.id === initial.staffId &&
      s.active &&
      (!initialService || s.serviceIds.includes(initialService.id)),
  );
  const initialDay =
    initial.date &&
    /^\d{4}-\d{2}-\d{2}$/.test(initial.date) &&
    !Number.isNaN(Date.parse(initial.date)) &&
    initial.date >= today &&
    initial.date <= maxDate
      ? initial.date
      : today;
  const [step, setStep] = useState(2);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const lastStep = useRef(step);
  const [serviceId, setServiceId] = useState(initialService?.id ?? "");
  const [staffId, setStaffId] = useState(initialStaff?.id ?? "any");
  const [date, setDate] = useState(initialDay);
  const [week, setWeek] = useState(() =>
    Math.floor((Date.parse(initialDay) - Date.parse(today)) / (7 * 86400000)),
  );
  const [slot, setSlot] = useState<Slot | null>(null);
  const [timePeriod, setTimePeriod] = useState("auto");
  const pendingTime = useRef(initial.time ?? "");
  const presetDate = useRef(initialDay);
  const [availability, setAvailability] = useState<{
    key: string;
    days: Availability;
  }>({ key: "", days: {} });
  const [retry, setRetry] = useState(0);
  const [name, setName] = useState(portfolioDemo ? "Тестовый клиент" : "");
  const [phone, setPhone] = useState(portfolioDemo ? "+70000000001" : "");
  const [note, setNote] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<SafeConfirmation | null>(null);
  const service = services.find((s) => s.id === serviceId);
  const selectedStaff = staff.find((s) => s.id === staffId);
  const eligibleStaff = staff.filter(
    (s) => s.active && s.serviceIds.includes(serviceId),
  );
  const weekStart = shiftDay(today, 7 * week);
  const calendarKey = [serviceId, staffId, weekStart, retry].join(":");
  const days = Array.from({ length: 7 }, (_, index) =>
    shiftDay(weekStart, index),
  ).filter((day) => day <= maxDate);
  const visibleAvailability =
    availability.key === calendarKey ? availability.days : {};
  const dateSlots = visibleAvailability[date] ?? [];
  const visibleSlots = dateSlots.filter(
    (item, index) =>
      dateSlots.findIndex(
        (other) => other.time === item.time && other.startsAt === item.startsAt,
      ) === index,
  );

  const periods = [
    { key: "morning", name: "Утро", from: 0, to: 12 },
    { key: "day", name: "День", from: 12, to: 17 },
    { key: "evening", name: "Вечер", from: 17, to: 24 },
  ].map(period => ({...period, slots: visibleSlots.filter(item => {
    const hour = Number(item.time.slice(0, 2));
    return hour >= period.from && hour < period.to;
  })})).filter(period => period.slots.length);
  const selectedPeriod = periods.find(period => period.key === timePeriod)
    ?? periods.find(period => period.slots.some(item => item.startsAt === slot?.startsAt))
    ?? periods[0];
  useEffect(() => {
    if (!serviceId) return;
    const controller = new AbortController();
    const requestedDays = Array.from({ length: 7 }, (_, index) =>
      shiftDay(weekStart, index),
    ).filter((day) => day <= maxDate);
    const load = async (day: string) => {
      try {
        const response = await fetch(
          `/api/public/availability?${new URLSearchParams({ serviceId, staffId, date: day })}`,
          { cache: "no-store", signal: controller.signal },
        );
        if (!response.ok) throw new Error("Ошибка загрузки");
        const result = (await response.json()) as { slots: Slot[] };
        return [day, result.slots] as const;
      } catch {
        return [day, null] as const;
      }
    };
    void Promise.all(requestedDays.map(load)).then((results) => {
      if (controller.signal.aborted) return;
      const byDay = Object.fromEntries(results);
      setAvailability({ key: calendarKey, days: byDay });
      if (!byDay[presetDate.current]?.length && !pendingTime.current) {
        const first = requestedDays.find(day => byDay[day]?.length);
        if(first) setDate(current => byDay[current]?.length ? current : first);
      }
      if (pendingTime.current) {
        const match = byDay[presetDate.current]?.find(
          (item) => item.time === pendingTime.current,
        );
        if (match) { setSlot(match); setStep(3); }
        pendingTime.current = "";
      }
    });
    return () => controller.abort();
  }, [serviceId, staffId, weekStart, maxDate, calendarKey]);

  useEffect(() => {
    if (lastStep.current !== step) {
      stepHeading.current?.focus();
      lastStep.current = step;
    }
  }, [step]);

  const goTo = (next: number) => {
    setError("");
    setStep(next);
  };
  const selectService = (id: string) => {
    setServiceId(id);
    if (
      !staff.some(
        (person) => person.id === staffId && person.serviceIds.includes(id),
      )
    )
      setStaffId("any");
    setSlot(null);
    setTimePeriod("auto");
    pendingTime.current = "";
  };
  const validPhone =
    phone.trim().replace(/\D/g, "").length >= 7 &&
    phone.trim().replace(/\D/g, "").length <= 15 &&
    /^\+?[\d\s().\-]+$/.test(phone.trim()) &&
    (!portfolioDemo || /^70000000\d{3}$/.test(phone.replace(/\D/g, "")));
  const validSlot = Boolean(slot && visibleAvailability[date]?.some(
    (item) => item.startsAt === slot.startsAt && item.staffId === slot.staffId,
  ));
  const canAdvance = step === 2 ? validSlot : validSlot && name.trim().length >= 2 && validPhone && consent;
  async function submit() {
    if (!service || !slot || !canAdvance || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/public/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId,
          staffId: slot.staffId,
          date,
          time: slot.time,
          startsAt: slot.startsAt,
          name: name.trim(),
          phone: phone.trim(),
          note: note.trim(),
          consent,
        }),
      });
      const result = (await response.json()) as {
        booking?: Pick<Booking, "id" | "serviceName" | "staffName" | "date" | "time" | "price" | "startsAt" | "endsAt">;
        telegramUrl?: string;
        error?: { message?: string; code?: string };
      };
      if (!response.ok || !result.booking) {
        if (
          response.status === 409 ||
          result.error?.code === "SLOT_UNAVAILABLE"
        ) {
          setSlot(null);
          setRetry((n) => n + 1);
          setStep(2);
        }
        throw new Error(
          result.error?.message ||
            "Не удалось создать запись. Попробуйте ещё раз.",
        );
      }
      const {
        id,
        serviceName,
        staffName,
        date: bookedDate,
        time,
        price,
        startsAt,
        endsAt,
      } = result.booking;
      const confirmation: SafeConfirmation = {
        id,
        serviceName,
        staffName,
        date: bookedDate,
        time,
        price,
        startsAt,
        endsAt,
        currency: business.currency,
        telegramUrl: result.telegramUrl,
        cancelHours: business.cancelHours,
        phone: business.phone,
      };
      setReceipt(confirmation);
      try {
        sessionStorage.setItem(confirmationKey, JSON.stringify(confirmation));
        router.push("/booking/success");
      } catch {
        /* the inline receipt still confirms a saved booking */
      }
    } catch (problem) {
      setError(
        problem instanceof Error
          ? problem.message
          : "Не удалось создать запись.",
      );
    } finally {
      setSubmitting(false);
    }
  }
  if (receipt)
    return (
      <section className="public-container p-booking-page">
        <ConfirmationCard confirmation={receipt} />
      </section>
    );

  return (
    <section className="public-container p-booking-page">
      <div className="p-booking-title">
        <Link href="/" className="p-breadcrumb">
          <ArrowLeft size={16} /> На главную
        </Link>
        <h1>Онлайн-запись</h1>
        <p>Выберите услугу и удобное время визита.</p>
      </div>
      <nav className="p-stage-nav" aria-label="Этапы записи">
        <button type="button" aria-current={step === 2 ? "step" : undefined} onClick={() => goTo(2)} disabled={submitting}>Выбор визита</button>
        <span aria-hidden="true">/</span>
        <button type="button" aria-current={step === 3 ? "step" : undefined} onClick={() => goTo(3)} disabled={!validSlot || submitting}>Контакты</button>
      </nav>
      <div className={`p-booking-grid ${step === 3 ? "p-contact-stage" : ""}`}>
        <div className="p-booking-card">
          {step === 2 && <>
            <div className="p-booking-step-head"><h2 ref={stepHeading} tabIndex={-1}>Услуга</h2></div>
            <div className="p-choice-list p-booking-services">
              {services
                .filter(
                  (item) =>
                    item.active,
                )
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={serviceId === item.id}
                    className={
                      serviceId === item.id
                        ? "p-choice p-choice-selected"
                        : "p-choice"
                    }
                    onClick={() => selectService(item.id)}
                  >
                    <span className="p-radio-dot" />
                    <span className="p-choice-main">
                      <strong>{item.name}</strong>
                      <span className="p-choice-meta">
                        <Clock3 size={15} /> {item.duration} мин
                      </span>
                    </span>
                    <strong className="p-choice-price">
                      {money(item.price, business.currency)}
                    </strong>
                  </button>
                ))}
              {!services.length && (
                <p className="p-empty">Нет доступных услуг.</p>
              )}
            </div>
            <div className="p-booking-step-head p-stage-heading"><h2>Специалист</h2></div>
            <div className="p-choice-list p-provider-list">
              {!service ? <p className="p-empty">Сначала выберите услугу.</p> : eligibleStaff.length === 0 ? (
                <p className="p-empty">
                  Для этой услуги пока нет специалистов. Выберите другую услугу.
                </p>
              ) : (
                <>
                  <button
                    type="button"
                    className={
                      staffId === "any"
                        ? "p-choice p-choice-selected"
                        : "p-choice"
                    }
                    aria-pressed={staffId === "any"}
                    onClick={() => {
                      setStaffId("any");
                      setSlot(null);
                    }}
                  >
                    <span className="p-choice-avatar">
                      <UsersRound size={23} />
                    </span>
                    <span className="p-choice-main">
                      <strong>Любой специалист</strong>
                      <small>Покажем все свободные интервалы</small>
                    </span>
                    <span className="p-radio-dot" />
                  </button>
                  {eligibleStaff.map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      className={
                        staffId === person.id
                          ? "p-choice p-choice-selected"
                          : "p-choice"
                      }
                      aria-pressed={staffId === person.id}
                      onClick={() => {
                        setStaffId(person.id);
                        setSlot(null);
                      }}
                    >
                      <span className="p-choice-avatar">
                        <SafeImage
                          src={person.avatarUrl}
                          fallback={initials(person.name)}
                          className="p-choice-photo"
                        />
                      </span>
                      <span className="p-choice-main">
                        <strong>{person.name}</strong>
                        <small>{person.title}</small>
                      </span>
                      <span className="p-radio-dot" />
                    </button>
                  ))}
                </>
              )}
            </div>
            <div className="p-booking-step-head p-stage-heading"><h2>Дата и время</h2></div>
            {!service ? <p className="p-empty">Выберите услугу, чтобы увидеть расписание.</p> : <div>
              <div className="p-calendar-head">
                <strong>
                  {dateLabel(weekStart, { month: "long", year: "numeric" })}
                </strong>
                <div>
                  <button
                    type="button"
                    className="p-square-button"
                    aria-label="Предыдущая неделя"
                    disabled={week === 0}
                    onClick={() => {
                      setWeek((n) => Math.max(n - 1, 0));
                      setDate(shiftDay(weekStart, -7));
                      setSlot(null);
                    }}
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <button
                    type="button"
                    className="p-square-button"
                    aria-label="Следующая неделя"
                    disabled={shiftDay(weekStart, 7) > maxDate}
                    onClick={() => {
                      setWeek((n) => n + 1);
                      setDate(shiftDay(weekStart, 7));
                      setSlot(null);
                    }}
                  >
                    <ChevronRight size={20} />
                  </button>
                </div>
              </div>
              <div className="p-calendar-grid">
                {days.map((day) => (
                  <button
                    key={day}
                    type="button"
                    disabled={!service || !visibleAvailability[day]?.length}
                    aria-pressed={date === day}
                    aria-label={
                      dateLabel(day) +
                      (visibleAvailability[day]?.length
                        ? ", есть свободное время"
                        : ", нет доступного времени")
                    }
                    className={`p-calendar-day${date === day ? " p-selected" : ""}`}
                    onClick={() => {
                      setDate(day);
                      setSlot(null);
                      pendingTime.current = "";
                    }}
                  >
                    <small>
                      {dateLabel(day, { weekday: "short" }).replace(".", "")}
                    </small>
                    <strong>{Number(day.slice(-2))}</strong>
                    <span>
                      {visibleAvailability[day] === undefined
                        ? "·"
                        : visibleAvailability[day] === null
                          ? "—"
                          : visibleAvailability[day].length
                            ? "есть места"
                            : "нет мест"}
                    </span>
                  </button>
                ))}
              </div>
              {availability.key !== calendarKey && (
                <p className="p-calendar-help" role="status">
                  Загружаем доступное время…
                </p>
              )}
              {Object.values(visibleAvailability).some(
                (value) => value === null,
              ) && (
                <div className="p-notice" role="alert">
                  Не удалось загрузить часть дней.{" "}
                  <button
                    type="button"
                    className="p-link-button"
                    onClick={() => setRetry((n) => n + 1)}
                  >
                    Повторить
                  </button>
                </div>
              )}
              <div className="p-times-heading">
                <h3>Свободное время</h3>
                <span>
                  {dateLabel(date, { day: "numeric", month: "long" })}
                </span>
              </div>
              {availability.key === calendarKey && !visibleSlots.length ? (
                <p className="p-empty">
                  Нет свободных интервалов. Выберите другой день или
                  специалиста.
                </p>
              ) : (
                <div className="p-time-selection">
                  <div className="p-periods" aria-label="Часть дня">
                    {periods.map(period => <button key={period.key} type="button" aria-pressed={selectedPeriod?.key===period.key} onClick={()=>setTimePeriod(period.key)}>{period.name} <span>{period.slots.length}</span></button>)}
                  </div>
                  <div className="p-slot-grid">
                  {selectedPeriod?.slots.map((item) => (
                    <button
                      type="button"
                      key={item.staffId + item.startsAt}
                      className={
                        slot?.startsAt === item.startsAt &&
                        slot.staffId === item.staffId
                          ? "p-time-button p-selected"
                          : "p-time-button"
                      }
                      aria-pressed={
                        slot?.startsAt === item.startsAt &&
                        slot?.staffId === item.staffId
                      }
                      onClick={() => setSlot(item)}
                    >
                      {item.time}
                    </button>
                  ))}
                  </div>
                </div>
              )}
              <p className="p-calendar-help">
                <Clock3 size={15} /> Время отображается в часовом поясе{" "}
                {business.timezone}.
              </p>
            </div>}
          </>}
          {step === 3 && (<>
            <div className="p-booking-step-head"><h2 ref={stepHeading} tabIndex={-1}>Контактные данные</h2><p>Проверьте выбранное время и оставьте контакты для связи.</p></div>
            <form
              className="p-client-form"
              id="client-data"
              onSubmit={(event) => {
                event.preventDefault();
                if (canAdvance) void submit();
              }}
            >
              {portfolioDemo && <p className="p-notice">В этой версии используются только тестовые контакты. Не вводите реальные персональные данные.</p>}
              <label className="p-field-label" htmlFor="client-name">
                Имя <span>*</span>
              </label>
              <input
                id="client-name"
                className="p-input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete={portfolioDemo ? "off" : "name"}
                readOnly={portfolioDemo}
                minLength={2}
                maxLength={100}
                placeholder="Как к вам обращаться?"
                required
              />
              <label className="p-field-label" htmlFor="client-phone">
                Телефон <span>*</span>
              </label>
              <input
                id="client-phone"
                className="p-input"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                type="tel"
                autoComplete={portfolioDemo ? "off" : "tel"}
                maxLength={30}
                placeholder="+7 (___) ___-__-__"
                required
              />
              {phone && !validPhone && (
                <p className="p-field-error">
                  {portfolioDemo ? "Используйте тестовый номер +7 000 000-00-01." : "Введите корректный номер телефона."}
                </p>
              )}
              {!portfolioDemo && <>
              <label className="p-field-label" htmlFor="client-note">
                Комментарий <small>необязательно</small>
              </label>
              <textarea
                id="client-note"
                className="p-input"
                rows={3}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={500}
                placeholder="Пожелания к визиту"
              />
              </>}
              <label className="p-consent">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                  required
                />
                <span>
                  Я согласен на обработку контактных данных согласно{" "}
                  <Link href="/privacy" target="_blank" rel="noopener noreferrer">
                    политике конфиденциальности
                  </Link>
                  .
                </span>
              </label>
            </form>
          </>)}
          {error && (
            <div className="p-error" role="alert">
              <AlertCircle size={18} />
              {error}
            </div>
          )}
          <div className={`p-booking-actions ${step === 2 ? "p-choose-actions" : ""}`}>
            {step === 2 && service && <span className="p-mobile-total"><b>{money(service.price,business.currency)}</b><small>{slot ? dateLabel(date,{day:"numeric",month:"short"})+" · "+slot.time : "Выберите время"}</small></span>}
            {step === 3 && <button type="button" className="p-btn p-btn-outline" disabled={submitting} onClick={() => goTo(2)}><ArrowLeft size={17} /> Изменить визит</button>}
            <button type={step === 3 ? "submit" : "button"} form={step === 3 ? "client-data" : undefined} disabled={!canAdvance || submitting} className="p-btn" onClick={step === 2 ? () => goTo(3) : undefined}>
              {submitting ? "Подтверждаем…" : step === 3 ? "Подтвердить запись" : "К контактам"} {step === 3 ? <Check size={17} /> : <ArrowRight size={17} />}
            </button>
          </div>
        </div>
        <aside className="p-summary">
          <div className="p-summary-head">
            <span className="p-summary-icon">
              <CalendarDays size={21} />
            </span>
            <div>
              <h2>Ваша запись</h2>
              <p>{business.name}</p>
            </div>
          </div>
          <div className="p-summary-content">
            <div>
              <small>Услуга</small>
              <strong>{service?.name || "Не выбрана"}</strong>
              {service && (
                <span className="p-summary-detail">
                  <Clock3 size={14} /> {service.duration} мин
                </span>
              )}
            </div>
            <div>
              <small>Специалист</small>
              <strong>
                {slot?.staffName || selectedStaff?.name || "Любой доступный"}
              </strong>
            </div>
            <div>
              <small>Дата и время</small>
              <strong>
                {slot
                  ? `${dateLabel(date, { day: "numeric", month: "long" })}, ${slot.time}`
                  : "Не выбраны"}
              </strong>
            </div>
            <div className="p-summary-total">
              <small>Итого</small>
              <strong>
                {service ? money(service.price, business.currency) : "—"}
              </strong>
            </div>
          </div>
          {step === 2 && <button type="button" className="p-btn p-summary-action" disabled={!validSlot} onClick={() => goTo(3)}>К контактам <ArrowRight size={17}/></button>}
          <div className="p-summary-note">
            <ShieldCheck size={17} />
            <span>Предоплата и регистрация не требуются.</span>
          </div>
        </aside>
      </div>
    </section>
  );
}
export function ConfirmationCard({
  confirmation,
}: {
  confirmation: SafeConfirmation | null;
}) {
  if (!confirmation)
    return (
      <div className="p-confirm-card">
        <CalendarDays size={40} />
        <h1>Запись не найдена</h1>
        <p>Здесь появится подтверждение после завершения записи.</p>
        <Link className="p-btn" href="/booking">
          Онлайн-запись <ArrowRight size={18} />
        </Link>
      </div>
    );
  const duration = Math.round(
    (Date.parse(confirmation.endsAt) - Date.parse(confirmation.startsAt)) /
      60000,
  );
  return (
    <div className="p-confirm-card">
      <div className="p-confirm-check">
        <BadgeCheck size={37} />
      </div>
      <h1>Вы записаны!</h1>
      <p>Ваш визит успешно подтверждён.</p>
      <div className="p-confirm-details">
        <div>
          <CalendarDays size={21} />
          <span>
            <small>Дата и время</small>
            <strong>
              {dateLabel(confirmation.date)} в {confirmation.time}
            </strong>
          </span>
        </div>
        <div>
          <UserRound size={21} />
          <span>
            <small>Специалист</small>
            <strong>{confirmation.staffName}</strong>
          </span>
        </div>
        <div>
          <Clock3 size={21} />
          <span>
            <small>{duration > 0 ? `${duration} мин` : "Услуга"}</small>
            <strong>{confirmation.serviceName}</strong>
          </span>
        </div>
        <div>
          <span>
            <small>Стоимость</small>
            <strong>{money(confirmation.price, confirmation.currency)}</strong>
          </span>
        </div>
      </div>
      {confirmation.telegramUrl &&
      /^https:\/\/t\.me\//.test(confirmation.telegramUrl) ? (
        <a
          href={confirmation.telegramUrl}
          className="p-btn"
          target="_blank"
          rel="noopener noreferrer"
        >
          Подключить Telegram <ArrowRight size={17} />
        </a>
      ) : (
        <p className="p-confirm-note">Telegram-уведомления пока недоступны.</p>
      )}
      <p className="p-confirm-note">
        Чтобы отменить или перенести запись, свяжитесь с бизнесом
        {confirmation.phone ? (
          <>
            {" "}
            по телефону{" "}
            <a href={`tel:${confirmation.phone.replace(/[^+\d]/g, "")}`}>
              {confirmation.phone}
            </a>
          </>
        ) : (
          ""
        )}
        .{" "}
        {confirmation.cancelHours > 0 &&
          `Не позднее чем за ${confirmation.cancelHours} ч до визита.`}
      </p>
      <Link className="p-text-link" href="/">
        Вернуться на главную <ArrowRight size={16} />
      </Link>
    </div>
  );
}
