"use client";
import { useState, type FormEvent } from "react";
import type { AdminData, Service, Staff, TimeOff } from "@/lib/types";
import { Plus, Trash2 } from "lucide-react";
import { api, Dialog, ErrorBox } from "./shared";

export function ServiceForm({
  service,
  data,
  onClose,
  onSaved,
}: {
  service?: Service;
  data: AdminData;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [value, setValue] = useState<Omit<Service, "id"> & { id?: string }>(
    service || {
      name: "",
      description: "",
      active: true,
      duration: 30,
      buffer: 0,
      price: 0,
      sortOrder: data.services.length,
    },
  );
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const change = <K extends keyof Service>(key: K, v: Service[K]) =>
    setValue((prev) => ({ ...prev, [key]: v }));
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api("/api/admin/services", "POST", value);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка сохранения");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      title={service ? "Редактирование услуги" : "Новая услуга"}
      onClose={onClose}
    >
      <form className="bp-form" onSubmit={submit}>
        <label>
          Название
          <input
            required
            maxLength={120}
            value={value.name}
            onChange={(e) => change("name", e.target.value)}
          />
        </label>
        <label>
          Описание
          <textarea
            rows={3}
            maxLength={1000}
            value={value.description}
            onChange={(e) => change("description", e.target.value)}
          />
        </label>
        <div className="bp-form-grid">
          <label>
            Цена ({data.business.currency})
            <input
              type="number"
              min={0}
              step="0.01"
              value={value.price}
              onChange={(e) => change("price", Number(e.target.value))}
              required
            />
          </label>
          <label>
            Длительность, мин
            <input
              type="number"
              min={5}
              max={720}
              value={value.duration}
              onChange={(e) => change("duration", Number(e.target.value))}
              required
            />
          </label>
          <label>
            Буфер, мин
            <input
              type="number"
              min={0}
              max={180}
              value={value.buffer}
              onChange={(e) => change("buffer", Number(e.target.value))}
              required
            />
          </label>
          <label>
            Порядок сортировки
            <input
              type="number"
              min={0}
              value={value.sortOrder}
              onChange={(e) => change("sortOrder", Number(e.target.value))}
              required
            />
          </label>
        </div>
        <label className="bp-check">
          <input
            type="checkbox"
            checked={value.active}
            onChange={(e) => change("active", e.target.checked)}
          />{" "}
          Доступна для записи
        </label>
        <p className="bp-help">
          Специалистов для услуги можно назначить в разделе «Команда». При
          деактивации история визитов сохраняется.
        </p>
        {error && <ErrorBox>{error}</ErrorBox>}
        <footer className="bp-dialog-foot">
          <button type="button" className="bp-button" onClick={onClose}>
            Отмена
          </button>
          <button className="bp-button bp-primary" disabled={busy}>
            {busy ? "Сохранение…" : "Сохранить"}
          </button>
        </footer>
      </form>
    </Dialog>
  );
}

const days = [
  { d: 1, name: "Понедельник" },
  { d: 2, name: "Вторник" },
  { d: 3, name: "Среда" },
  { d: 4, name: "Четверг" },
  { d: 5, name: "Пятница" },
  { d: 6, name: "Суббота" },
  { d: 0, name: "Воскресенье" },
];
function asLocalInput(iso: string, timezone: string) {
  if (!iso) return "";
  try {
    const p = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(iso));
    const get = (type: string) => p.find((x) => x.type === type)?.value;
    return (
      get("year") +
      "-" +
      get("month") +
      "-" +
      get("day") +
      "T" +
      get("hour") +
      ":" +
      get("minute")
    );
  } catch {
    return iso.slice(0, 16);
  }
}
function localToIso(local: string, zone: string) {
  if (!local) return "";
  const [date, time] = local.split("T");
  const base = Date.parse(date + "T" + time + ":00Z");
  if (!Number.isFinite(base)) return "";
  let utc = base;
  for (let i = 0; i < 3; i++) {
    const observed = asLocalInput(new Date(utc).toISOString(), zone);
    const delta = base - Date.parse(observed + ":00Z");
    if (!delta) break;
    utc += delta;
  }
  return new Date(utc).toISOString();
}
export function StaffForm({
  person,
  data,
  onClose,
  onSaved,
}: {
  person?: Staff;
  data: AdminData;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [value, setValue] = useState<Omit<Staff, "id"> & { id?: string }>(
    person || {
      name: "",
      title: "",
      bio: "",
      active: true,
      serviceIds: [],
      hours: days
        .slice(0, 5)
        .map(({ d }) => ({ weekday: d, start: "09:00", end: "18:00" })),
      timeOff: [],
    },
  );
  const [tab, setTab] = useState("profile"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const change = <K extends keyof Staff>(key: K, v: Staff[K]) =>
    setValue((prev) => ({ ...prev, [key]: v }));
  function changeHour(i: number, field: "start" | "end", text: string) {
    change(
      "hours",
      value.hours.map((h, n) => (n === i ? { ...h, [field]: text } : h)),
    );
  }
  function addHour(day: number) {
    change("hours", [
      ...value.hours,
      { weekday: day, start: "09:00", end: "18:00" },
    ]);
  }
  function setTimeOff(i: number, field: keyof TimeOff, text: string) {
    change(
      "timeOff",
      value.timeOff.map((t, n) => (n === i ? { ...t, [field]: text } : t)),
    );
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!value.name.trim() || !value.title.trim()) {
      setError("Заполните имя и должность в профиле.");
      setTab("profile");
      return;
    }
    if (value.hours.some((h) => h.start >= h.end)) {
      setError("Начало рабочего интервала должно быть раньше окончания.");
      setTab("hours");
      return;
    }
    if (value.timeOff.some((t) => !t.start || !t.end || t.start >= t.end)) {
      setError("Укажите корректные даты исключения.");
      setTab("off");
      return;
    }
    setBusy(true);
    try {
      await api("/api/admin/staff", "POST", value);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка сохранения");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      title={person ? "Сотрудник · " + person.name : "Новый сотрудник"}
      subtitle="Сведения, назначенные услуги и расписание работы."
      onClose={onClose}
      wide
    >
      <div className="bp-tabs">
        {[
          ["profile", "Профиль"],
          ["hours", "График"],
          ["off", "Исключения"],
        ].map(([key, title]) => (
          <button
            type="button"
            key={key}
            className={tab === key ? "active" : ""}
            onClick={() => setTab(key)}
          >
            {title}
          </button>
        ))}
      </div>
      <form className="bp-form" onSubmit={submit}>
        {tab === "profile" && (
          <>
            <div className="bp-form-grid">
              <label>
                Имя
                <input
                  required
                  maxLength={100}
                  value={value.name}
                  onChange={(e) => change("name", e.target.value)}
                />
              </label>
              <label>
                Должность
                <input
                  required
                  maxLength={100}
                  value={value.title}
                  onChange={(e) => change("title", e.target.value)}
                />
              </label>
            </div>
            <label>
              Описание
              <textarea
                maxLength={1000}
                rows={3}
                value={value.bio}
                onChange={(e) => change("bio", e.target.value)}
              />
            </label>
            <label>
              Ссылка на фото
              <input
                type="url"
                value={value.avatarUrl || ""}
                onChange={(e) => change("avatarUrl", e.target.value)}
              />
            </label>
            <label className="bp-check">
              <input
                type="checkbox"
                checked={value.active}
                onChange={(e) => change("active", e.target.checked)}
              />{" "}
              Принимает записи
            </label>
            <span className="bp-label">Назначенные услуги</span>
            <div className="bp-checklist">
              {data.services.map((s) => (
                <label key={s.id} className="bp-check">
                  <input
                    type="checkbox"
                    checked={value.serviceIds.includes(s.id)}
                    onChange={(e) =>
                      change(
                        "serviceIds",
                        e.target.checked
                          ? [...value.serviceIds, s.id]
                          : value.serviceIds.filter((id) => id !== s.id),
                      )
                    }
                  />
                  {s.name}
                </label>
              ))}
            </div>
          </>
        )}
        {tab === "hours" && (
          <div className="bp-hours">
            {days.map(({ d, name }) => (
              <div className="bp-hour-day" key={d}>
                <div className="bp-hour-title">
                  <b>{name}</b>
                  <button
                    type="button"
                    className="bp-icon"
                    aria-label={"Добавить интервал: " + name}
                    onClick={() => addHour(d)}
                  >
                    <Plus size={17} />
                  </button>
                </div>
                <div className="bp-hour-intervals">
                  {value.hours.map((h, i) =>
                    h.weekday === d ? (
                      <div className="bp-hour-row" key={i}>
                        <input
                          aria-label="Начало"
                          type="time"
                          required
                          value={h.start}
                          onChange={(e) =>
                            changeHour(i, "start", e.target.value)
                          }
                        />
                        <span>—</span>
                        <input
                          aria-label="Конец"
                          type="time"
                          required
                          value={h.end}
                          onChange={(e) => changeHour(i, "end", e.target.value)}
                        />
                        <button
                          type="button"
                          aria-label="Удалить интервал"
                          className="bp-icon"
                          onClick={() =>
                            change(
                              "hours",
                              value.hours.filter((_, n) => n !== i),
                            )
                          }
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ) : null,
                  )}
                  {!value.hours.some((h) => h.weekday === d) && (
                    <span className="bp-help">Выходной</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        {tab === "off" && (
          <>
            <p className="bp-help">
              Отпуска и другие периоды недоступности. Часовой пояс:{" "}
              {data.business.timezone}.
            </p>
            {value.timeOff.map((t, i) => (
              <div className="bp-exception" key={i}>
                <div className="bp-form-grid">
                  <label>
                    Начало
                    <input
                      required
                      type="datetime-local"
                      value={asLocalInput(t.start, data.business.timezone)}
                      onChange={(e) =>
                        setTimeOff(
                          i,
                          "start",
                          localToIso(e.target.value, data.business.timezone),
                        )
                      }
                    />
                  </label>
                  <label>
                    Окончание
                    <input
                      required
                      type="datetime-local"
                      value={asLocalInput(t.end, data.business.timezone)}
                      onChange={(e) =>
                        setTimeOff(
                          i,
                          "end",
                          localToIso(e.target.value, data.business.timezone),
                        )
                      }
                    />
                  </label>
                </div>
                <label>
                  Причина
                  <input
                    maxLength={150}
                    value={t.reason || ""}
                    onChange={(e) => setTimeOff(i, "reason", e.target.value)}
                  />
                </label>
                <button
                  className="bp-button bp-text-danger"
                  type="button"
                  onClick={() =>
                    change(
                      "timeOff",
                      value.timeOff.filter((_, n) => n !== i),
                    )
                  }
                >
                  <Trash2 size={15} /> Удалить
                </button>
              </div>
            ))}
            <button
              type="button"
              className="bp-button"
              onClick={() =>
                change("timeOff", [
                  ...value.timeOff,
                  { start: "", end: "", reason: "" },
                ])
              }
            >
              <Plus size={16} /> Добавить исключение
            </button>
          </>
        )}
        {error && <ErrorBox>{error}</ErrorBox>}
        <footer className="bp-dialog-foot">
          <button type="button" className="bp-button" onClick={onClose}>
            Отмена
          </button>
          <button className="bp-button bp-primary" disabled={busy}>
            {busy ? "Сохранение…" : "Сохранить"}
          </button>
        </footer>
      </form>
    </Dialog>
  );
}
