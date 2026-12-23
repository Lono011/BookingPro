"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { AdminData, Booking, Slot } from "@/lib/types";
import { CalendarClock, Check, X } from "lucide-react";
import {
  api,
  BookingSummary,
  Dialog,
  ErrorBox,
  localDate,
  shiftDate,
  statuses,
} from "./shared";

export type BookingPreset = {date:string; staffId?:string; time?:string};

export function BookingEditor({
  data,
  onClose,
  onSaved,
  booking,
  preset,
}: {
  data: AdminData;
  onClose: () => void;
  onSaved: () => void;
  booking?: Booking;
  preset?: BookingPreset;
}) {
  const { business, services, staff } = data;
  const [serviceId, setServiceId] = useState(
    booking?.serviceId || services.find((s) => s.active && (!preset?.staffId || staff.some(p=>p.id===preset.staffId&&p.serviceIds.includes(s.id))))?.id || services.find(s=>s.active)?.id || "",
  );
  const [staffId, setStaffId] = useState(booking?.staffId || (staff.some(p=>p.id===preset?.staffId&&p.serviceIds.includes(serviceId))?preset?.staffId:"") || "");
  const today = localDate(business.timezone);
  const [date, setDate] = useState(booking?.date || preset?.date || today),
    [slot, setSlot] = useState<Slot | null>(null),
    [result, setResult] = useState<{
      key: string;
      slots: Slot[];
      error: string;
    } | null>(null);
  const [name, setName] = useState(""),
    [phone, setPhone] = useState(""),
    [note, setNote] = useState(""),
    [consent, setConsent] = useState(false);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const suggestedTime = useRef(preset?.time || "");
  const key = serviceId + "|" + staffId + "|" + date;
  const slots = result?.key === key ? result.slots : [];
  const slotError = result?.key === key ? result.error : "";
  const loading = Boolean(serviceId && date && result?.key !== key);
  useEffect(() => {
    let canceled = false;
    if (!serviceId || !date) return;
    const q = new URLSearchParams({
      serviceId,
      staffId: staffId || "any",
      date,
    });
    api<{ slots: Slot[] }>("/api/public/availability?" + q)
      .then((r) => {
        if (!canceled) {
          setResult({ key, slots: r.slots || [], error: "" });
          if(suggestedTime.current){
            const match=r.slots?.find(s=>s.time===suggestedTime.current);
            if(match)setSlot(match);
            suggestedTime.current="";
          }
        }
      })
      .catch((e) => {
        if (!canceled) setResult({ key, slots: [], error: e.message });
      });
    return () => {
      canceled = true;
    };
  }, [serviceId, staffId, date, key]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!slot) {
      setError("Выберите доступное время");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (booking)
        await api("/api/admin/bookings", "PATCH", {
          id: booking.id,
          date,
          time: slot.time,
          staffId: slot.staffId,
          startsAt: slot.startsAt,
        });
      else
        await api("/api/admin/bookings", "POST", {
          serviceId,
          staffId: slot.staffId,
          date,
          time: slot.time,
          startsAt: slot.startsAt,
          name,
          phone,
          note,
          consent,
        });
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось сохранить");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      title={booking ? "Перенести запись" : "Новая запись"}
      subtitle={
        booking
          ? booking.serviceName + " · " + booking.customerName
          : "Выберите услугу, специалиста и свободное время."
      }
      onClose={onClose}
      wide
    >
      <form className="bp-form" onSubmit={submit}>
        {!booking && (
          <label>
            Услуга
            <select
              aria-label="Услуга"
              value={serviceId}
              onChange={(e) => {
                setServiceId(e.target.value);
                setStaffId("");
                setSlot(null);
              }}
              required
            >
              <option value="" disabled>
                Выберите услугу
              </option>
              {services
                .filter((s) => s.active)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.duration} мин)
                  </option>
                ))}
            </select>
          </label>
        )}
        <div className="bp-form-grid">
          <label>
            Специалист
            <select
              aria-label="Специалист"
              value={staffId}
              onChange={(e) => {
                setStaffId(e.target.value);
                setSlot(null);
              }}
            >
              <option value="">Любой доступный</option>
              {staff
                .filter((s) => s.active && s.serviceIds.includes(serviceId))
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Дата
            <input
              type="date"
              min={today}
              max={shiftDate(today, business.maxDays)}
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setSlot(null);
              }}
              required
            />
          </label>
        </div>
        <label>Доступное время</label>
        {loading ? (
          <span className="bp-help">Проверяем расписание…</span>
        ) : slotError ? (
          <ErrorBox>{slotError}</ErrorBox>
        ) : slots.length === 0 ? (
          <span className="bp-help">
            Нет свободных интервалов. Выберите другую дату.
          </span>
        ) : (
          <div className="bp-slots">
            {slots.map((s) => (
              <button
                type="button"
                className={
                  "bp-slot" +
                  (slot?.startsAt === s.startsAt && slot.staffId === s.staffId
                    ? " active"
                    : "")
                }
                key={s.startsAt + s.staffId}
                onClick={() => setSlot(s)}
              >
                {s.time}
                <small>{s.staffName}</small>
              </button>
            ))}
          </div>
        )}
        {!booking && (
          <>
            <div className="bp-form-grid">
              <label>
                Имя клиента
                <input
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Имя и фамилия"
                />
              </label>
              <label>
                Телефон
                <input
                  type="tel"
                  required
                  value={phone}
                  maxLength={30}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+7 900 000-00-00"
                />
              </label>
            </div>
            <label>
              Комментарий
              <textarea
                value={note}
                maxLength={500}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
              />
            </label>
            <label className="bp-check">
              <input
                type="checkbox"
                required
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />{" "}
              Клиент согласился на обработку контактных данных
            </label>
          </>
        )}
        {error && <ErrorBox>{error}</ErrorBox>}
        <footer className="bp-dialog-foot">
          <button type="button" className="bp-button" onClick={onClose}>
            Отмена
          </button>
          <button className="bp-button bp-primary" disabled={busy || !slot}>
            {busy ? "Сохранение…" : booking ? "Перенести" : "Создать запись"}
          </button>
        </footer>
      </form>
    </Dialog>
  );
}

export function BookingDetails({
  data,
  booking,
  onClose,
  onSaved,
}: {
  data: AdminData;
  booking: Booking;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [target, setTarget] = useState<Booking["status"] | null>(null),
    [reschedule, setReschedule] = useState(false);
  async function update() {
    if (!target) return;
    setBusy(true);
    setError("");
    try {
      await api("/api/admin/bookings", "PATCH", {
        id: booking.id,
        status: target,
      });
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка сохранения");
    } finally {
      setBusy(false);
    }
  }
  if (reschedule)
    return (
      <BookingEditor
        data={data}
        booking={booking}
        onClose={() => setReschedule(false)}
        onSaved={onSaved}
      />
    );
  return (
    <Dialog
      title="Детали записи"
      subtitle={booking.serviceName}
      onClose={onClose}
    >
      <BookingSummary booking={booking} business={data.business} />
      {target ? (
        <div className="bp-confirm">
          <b>Подтвердите изменение</b>
          <p>
            Новый статус: «{statuses[target]}».{" "}
            {target === "cancelled" &&
              "Это время снова станет доступным для записи."}
          </p>
          <div className="bp-actions">
            <button
              className="bp-button"
              disabled={busy}
              onClick={() => setTarget(null)}
            >
              Назад
            </button>
            <button
              className={
                "bp-button " +
                (target === "cancelled" ? "bp-danger" : "bp-primary")
              }
              disabled={busy}
              onClick={update}
            >
              {busy ? "Сохранение…" : "Подтвердить"}
            </button>
          </div>
        </div>
      ) : booking.status === "confirmed" ? (
        <div className="bp-details-actions">
          <button className="bp-button" onClick={() => setReschedule(true)}>
            <CalendarClock size={16} /> Перенести
          </button>
          <button className="bp-button" onClick={() => setTarget("completed")}>
            <Check size={16} /> Завершить
          </button>
          <button className="bp-button" onClick={() => setTarget("no-show")}>
            Неявка
          </button>
          <button
            className="bp-button bp-text-danger"
            onClick={() => setTarget("cancelled")}
          >
            <X size={16} /> Отменить запись
          </button>
        </div>
      ) : null}
      {error && <ErrorBox>{error}</ErrorBox>}
    </Dialog>
  );
}
