"use client";
import { useEffect, useRef, type ReactNode } from "react";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Loader2,
  X,
} from "lucide-react";
import type { Booking, Business } from "@/lib/types";

export const statuses = {
  confirmed: "Подтверждена",
  completed: "Завершена",
  cancelled: "Отменена",
  "no-show": "Неявка",
} as const;

export function localDate(timezone: string, value: Date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  return ["year", "month", "day"]
    .map((type) => parts.find((part) => part.type === type)?.value)
    .join("-");
}
export function shiftDate(date: string, days: number) {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function prettyDate(date: string, short = false) {
  if (!date) return "—";
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: short ? "short" : "long",
    timeZone: "UTC",
  }).format(new Date(date.slice(0, 10) + "T12:00:00Z"));
}
export function money(value: number, currency = "RUB") {
  try {
    return new Intl.NumberFormat("ru-RU", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return new Intl.NumberFormat("ru-RU").format(value) + " " + currency;
  }
}
export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");
}
export function formatDateTime(iso: string, timezone: string) {
  return new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: timezone,
  }).format(new Date(iso));
}
export function Status({ status }: { status: Booking["status"] }) {
  return (
    <span className={"bp-status bp-" + status}>
      <i />
      {statuses[status]}
    </span>
  );
}
export function Brand() {
  return (
    <div className="bp-brand">
      <span className="bp-mark">
        <CalendarDays size={21} strokeWidth={2.2} />
      </span>
      <span>
        Booking<span className="bp-brand-pro">Pro</span>
      </span>
    </div>
  );
}
export function Empty({
  title = "Пока ничего нет",
  children,
}: {
  title?: string;
  children?: ReactNode;
}) {
  return (
    <div className="bp-empty">
      <CalendarDays size={30} strokeWidth={1.5} />
      <b>{title}</b>
      {children && <div>{children}</div>}
    </div>
  );
}
export function ErrorBox({ children }: { children: ReactNode }) {
  return (
    <p className="bp-error" role="alert">
      <AlertCircle size={17} />
      {children}
    </p>
  );
}
export function Pending() {
  return (
    <div className="bp-loading">
      <Loader2 className="bp-spin" /> Загрузка…
    </div>
  );
}
export function Toast({
  text,
  onClose,
}: {
  text: string;
  onClose: () => void;
}) {
  useEffect(() => {
    const timer = setTimeout(onClose, 4000);
    return () => clearTimeout(timer);
  }, [text, onClose]);
  return (
    <div className="bp-toast" role="status">
      <CheckCircle2 size={20} />
      {text}
      <button
        className="bp-icon"
        aria-label="Закрыть уведомление"
        onClick={onClose}
      >
        <X size={16} />
      </button>
    </div>
  );
}
export function Dialog({
  title,
  subtitle,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
    return () => {
      if (el?.open) el.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={"bp-dialog" + (wide ? " bp-dialog-wide" : "")}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose();
        }
      }}
    >
      <header className="bp-dialog-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <button className="bp-icon" aria-label="Закрыть" onClick={onClose}>
          <X size={21} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function BookingSummary({
  booking,
  business,
}: {
  booking: Booking;
  business: Business;
}) {
  return (
    <dl className="bp-summary">
      <div>
        <dt>Клиент</dt>
        <dd>{booking.customerName}</dd>
      </div>
      <div>
        <dt>Телефон</dt>
        <dd>{booking.phone}</dd>
      </div>
      <div>
        <dt>Услуга</dt>
        <dd>{booking.serviceName}</dd>
      </div>
      <div>
        <dt>Специалист</dt>
        <dd>{booking.staffName}</dd>
      </div>
      <div>
        <dt>Визит</dt>
        <dd>
          {prettyDate(booking.date)}, {booking.time}
        </dd>
      </div>
      <div>
        <dt>Стоимость</dt>
        <dd>{money(booking.price, business.currency)}</dd>
      </div>
      <div>
        <dt>Статус</dt>
        <dd>
          <Status status={booking.status} />
        </dd>
      </div>
      {booking.note && (
        <div>
          <dt>Комментарий</dt>
          <dd>{booking.note}</dd>
        </div>
      )}
    </dl>
  );
}
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
export async function api<T>(
  url: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const r = await fetch(url, {
    method,
    headers:
      body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || data.success === false)
    throw new ApiError(
      data?.error?.message ||
        "Не удалось выполнить операцию. Попробуйте ещё раз.",
      r.status,
    );
  return data as T;
}
