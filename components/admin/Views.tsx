"use client";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Filter,
  Plus,
  Search,
} from "lucide-react";
import Link from "next/link";
import type { BookingPreset } from "./BookingForms";
import type { AdminData, Booking, Customer, Service, Staff } from "@/lib/types";
import {
  Dialog,
  Empty,
  initials,
  localDate,
  money,
  prettyDate,
  shiftDate,
  Status,
  statuses,
} from "./shared";

export function BookingTable({
  entries,
  currency,
  onSelect,
  compact = false,
}: {
  entries: Booking[];
  currency: string;
  onSelect: (b: Booking) => void;
  compact?: boolean;
}) {
  if (!entries.length)
    return (
      <Empty title="Нет записей">
        <span className="bp-help">
          Записи появятся здесь после бронирования.
        </span>
      </Empty>
    );
  return (
    <div className="bp-table-wrap">
      <table className="bp-table">
        <thead>
          <tr>
            <th>Клиент</th>
            <th>Услуга</th>
            <th>Специалист</th>
            <th>Дата и время</th>
            <th>Статус</th>
            {!compact && <th>Стоимость</th>}
            <th aria-label="Действия" />
          </tr>
        </thead>
        <tbody>
          {entries.map((b) => (
            <tr key={b.id}>
              <td>
                <div className="bp-person">
                  <span className="bp-avatar">{initials(b.customerName)}</span>
                  <div>
                    <b>{b.customerName}</b>
                    {!compact && <small>{b.phone}</small>}
                  </div>
                </div>
              </td>
              <td>{b.serviceName}</td>
              <td>{b.staffName}</td>
              <td>
                <b>{prettyDate(b.date, true)}</b>
                <small>{b.time}</small>
              </td>
              <td>
                <Status status={b.status} />
              </td>
              {!compact && (
                <td>
                  <b>{money(b.price, currency)}</b>
                </td>
              )}
              <td>
                <button
                  className="bp-icon"
                  aria-label={"Открыть запись " + b.customerName}
                  onClick={() => onSelect(b)}
                >
                  <ChevronRight size={19} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Overview({
  data,
  onSelect,
}: {
  data: AdminData;
  onSelect: (b: Booking) => void;
}) {
  const { business, bookings } = data;
  const today = localDate(business.timezone);
  const [day, setDay] = useState(today);
  const entries = bookings.filter(b => b.date === day && b.status !== "cancelled").sort((a,b) => a.time.localeCompare(b.time));
  const pending = entries.filter(b => b.status === "confirmed");
  const completed = entries.filter(b => b.status === "completed");
  const [now] = useState(() => Date.now());
  const upcoming = bookings.filter(b => b.status === "confirmed" && Date.parse(b.startsAt) >= now).sort((a,b) => a.startsAt.localeCompare(b.startsAt)).slice(0,5);
  const endTime = (b:Booking) => new Intl.DateTimeFormat("ru-RU",{hour:"2-digit",minute:"2-digit",timeZone:business.timezone}).format(new Date(b.endsAt));
  return (
    <div className="bp-day-desk">
      <section className="bp-desk-main">
        <div className="bp-desk-date">
          <div className="bp-desk-date-buttons">
            <button type="button" className="bp-icon" aria-label="Предыдущий день" onClick={()=>setDay(shiftDate(day,-1))}><ChevronLeft size={20}/></button>
            <label className="bp-desk-datepicker"><span>{prettyDate(day)}</span><input type="date" aria-label="Выбрать день" value={day} onChange={e=>{if(e.target.value)setDay(e.target.value)}}/></label>
            <button type="button" className="bp-icon" aria-label="Следующий день" onClick={()=>setDay(shiftDate(day,1))}><ChevronRight size={20}/></button>
            <button className="bp-button" type="button" onClick={()=>setDay(today)}>Сегодня</button>
          </div>
          <Link className="bp-button bp-subtle" href="/admin/calendar">Календарь <ArrowRight size={16}/></Link>
        </div>
        <div className="bp-metrics bp-desk-totals">
          <div><small>Запланировано</small><strong>{pending.length}</strong></div>
          <div><small>Завершено</small><strong>{completed.length}</strong></div>
          <div><small>Стоимость визитов</small><strong>{money(entries.filter(b=>b.status!=="no-show").reduce((sum,b)=>sum+b.price,0),business.currency)}</strong></div>
        </div>
        <div className="bp-desk-list-head"><span>Время</span><span>Клиент / услуга</span><span>Мастер</span><span>Статус</span><span/></div>
        <div className="bp-desk-list">
          {entries.length?entries.map(b=>
            <button type="button" key={b.id} className="bp-desk-row" onClick={()=>onSelect(b)} aria-label={"Открыть запись "+b.customerName}>
              <span className="bp-desk-time"><b>{b.time}</b><small>до {endTime(b)}</small></span>
              <span className="bp-desk-client"><b>{b.customerName}</b><small>{b.serviceName}</small><small className="bp-desk-mobile-staff">{b.staffName}</small></span>
              <span className="bp-desk-staff">{b.staffName}</span>
              <Status status={b.status}/><ChevronRight size={16}/>
            </button>
          ):<Empty title="На этот день записей нет"><span className="bp-help">Выберите другой день или создайте запись.</span></Empty>}
        </div>
      </section>
      <aside className="bp-desk-rail">
        <h2>Следующие визиты</h2>
        {upcoming.length?upcoming.map(b=><button type="button" className="bp-desk-next" key={b.id} onClick={()=>onSelect(b)}>
          <span className="bp-desk-next-date"><b>{b.time}</b><small>{prettyDate(b.date,true)}</small></span>
          <span><b>{b.customerName}</b><small>{b.serviceName} · {b.staffName}</small></span>
        </button>):<Empty title="Нет предстоящих визитов"/>}
        <Link href="/admin/bookings" className="bp-next-link">Все записи <ArrowRight size={16}/></Link>
      </aside>
    </div>
  );
}

const perPage = 12;
export function BookingsView({
  data,
  onSelect,
}: {
  data: AdminData;
  onSelect: (b: Booking) => void;
}) {
  const [query, setQuery] = useState(""),
    [date, setDate] = useState(""),
    [person, setPerson] = useState(""),
    [status, setStatus] = useState(""),
    [page, setPage] = useState(1);
  const entries = useMemo(
    () =>
      data.bookings
        .filter(
          (b) =>
            (!date || b.date === date) &&
            (!person || b.staffId === person) &&
            (!status || b.status === status) &&
            (!query ||
              [b.customerName, b.phone, b.serviceName].some((s) =>
                s.toLowerCase().includes(query.toLowerCase()),
              )),
        )
        .sort((a, b) => b.startsAt.localeCompare(a.startsAt)),
    [data.bookings, date, person, status, query],
  );
  const pages = Math.max(1, Math.ceil(entries.length / perPage)),
    actualPage = Math.min(page, pages);
  return (
    <section className="bp-panel">
      <div className="bp-filters">
        <label className="bp-search">
          <Search size={18} />
          <input
            aria-label="Поиск записи"
            placeholder="Имя, телефон, услуга"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <div className="bp-filter-right">
          <Filter size={17} />
          <input
            type="date"
            aria-label="Дата"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setPage(1);
            }}
          />
          <select
            aria-label="Специалист"
            value={person}
            onChange={(e) => {
              setPerson(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Все специалисты</option>
            {data.staff.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Статус"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Все статусы</option>
            {Object.entries(statuses).map(([v, n]) => (
              <option value={v} key={v}>
                {n}
              </option>
            ))}
          </select>
          {(query || date || person || status) && (
            <button
              className="bp-button bp-subtle"
              onClick={() => {
                setQuery("");
                setDate("");
                setPerson("");
                setStatus("");
                setPage(1);
              }}
            >
              Сбросить
            </button>
          )}
        </div>
      </div>
      <BookingTable
        entries={entries.slice(
          (actualPage - 1) * perPage,
          actualPage * perPage,
        )}
        currency={data.business.currency}
        onSelect={onSelect}
      />
      <div className="bp-pagination">
        <span>
          {entries.length
            ? (actualPage - 1) * perPage +
              1 +
              "–" +
              Math.min(actualPage * perPage, entries.length)
            : 0}{" "}
          из {entries.length}
        </span>
        <div>
          <button
            className="bp-icon"
            aria-label="Предыдущая страница"
            disabled={actualPage <= 1}
            onClick={() => setPage(actualPage - 1)}
          >
            <ChevronLeft size={18} />
          </button>
          <span>
            {actualPage} / {pages}
          </span>
          <button
            className="bp-icon"
            aria-label="Следующая страница"
            disabled={actualPage >= pages}
            onClick={() => setPage(actualPage + 1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
    </section>
  );
}

export function CalendarView({
  data,
  onSelect,
  onCreate,
}: {
  data: AdminData;
  onSelect: (b: Booking) => void;
  onCreate: (preset:BookingPreset) => void;
}) {
  const today = localDate(data.business.timezone);
  const [date, setDate] = useState(today),
    [mode, setMode] = useState<"week" | "day">("day"),
    [staffId, setStaffId] = useState("");
  const monday = shiftDate(
    date,
    -((new Date(date + "T12:00:00Z").getUTCDay() + 6) % 7),
  );
  const dates = Array.from({ length: 7 }, (_, i) => shiftDate(monday, i));
  const columns =
    mode === "week"
      ? dates.map((d) => ({
          key: d,
          title: new Intl.DateTimeFormat("ru-RU", {
            weekday: "short",
            timeZone: "UTC",
          }).format(new Date(d + "T12:00:00Z")),
          subtitle: prettyDate(d, true),
          date: d,
          staffId,
        }))
      : data.staff
          .filter((s) => !staffId || s.id === staffId)
          .map((s) => ({
            key: s.id,
            title: s.name,
            subtitle: s.title,
            date,
            staffId: s.id,
          }));
  const active = data.bookings.filter((b) => b.status !== "cancelled");
  let displayed = 0;
  columns.forEach(
    (c) =>
      (displayed += active.filter(
        (b) => b.date === c.date && (!c.staffId || c.staffId === b.staffId),
      ).length),
  );
  return (
    <section className="bp-panel">
      <div className="bp-calendar-controls">
        <div className="bp-calendar-nav">
          <button
            className="bp-icon"
            aria-label="Предыдущий период"
            onClick={() => setDate(shiftDate(date, mode === "week" ? -7 : -1))}
          >
            <ChevronLeft size={20} />
          </button>
          <h2>
            {mode === "week"
              ? prettyDate(monday, true) + " — " + prettyDate(dates[6], true)
              : prettyDate(date)}
          </h2>
          <button
            className="bp-icon"
            aria-label="Следующий период"
            onClick={() => setDate(shiftDate(date, mode === "week" ? 7 : 1))}
          >
            <ChevronRight size={20} />
          </button>
          <button className="bp-button" onClick={() => setDate(today)}>
            Сегодня
          </button>
        </div>
        <div className="bp-calendar-filters">
          <select
            aria-label="Выбрать сотрудника"
            value={staffId}
            onChange={(e) => setStaffId(e.target.value)}
          >
            <option value="">Все специалисты</option>
            {data.staff.map((s) => (
              <option value={s.id} key={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <div className="bp-switch">
            <button
              className={mode === "day" ? "active" : ""}
              aria-pressed={mode === "day"}
              onClick={() => setMode("day")}
            >
              День
            </button>
            <button
              className={mode === "week" ? "active" : ""}
              aria-pressed={mode === "week"}
              onClick={() => setMode("week")}
            >
              Неделя
            </button>
          </div>
        </div>
      </div>
      <div className="bp-calendar-scroll">
        <div className="bp-timetable" style={{gridTemplateColumns:"62px repeat("+Math.max(1,columns.length)+", minmax("+(mode==="week"?"144px":"195px")+",1fr))"}}>
          <div className="bp-time-head">Время</div>
          {columns.map(c=><header key={c.key} className={"bp-time-head "+(c.date===today?"today":"")}><b>{c.title}</b><small>{c.subtitle}</small></header>)}
          {Array.from({length:24},(_,h)=>h).filter(h=>h>=8&&h<=21 || active.some(b=>columns.some(c=>b.date===c.date&&(!c.staffId||b.staffId===c.staffId))&&Number(b.time.slice(0,2))===h)).map(hour=><div key={hour} className="bp-hour-row">
            <div className="bp-hour-label">{String(hour).padStart(2,"0")}:00</div>
            {columns.map(c=><div className="bp-hour-cell" key={c.key}>
              {active.filter(b=>b.date===c.date&&(!c.staffId||b.staffId===c.staffId)&&Number(b.time.slice(0,2))===hour).sort((a,b)=>a.time.localeCompare(b.time)).map(b=><button key={b.id} className={"bp-event "+b.status} onClick={()=>onSelect(b)}><span>{b.time}–{new Intl.DateTimeFormat("ru-RU",{hour:"2-digit",minute:"2-digit",timeZone:data.business.timezone}).format(new Date(b.endsAt))}</span><b>{b.customerName}</b><small>{b.serviceName}{mode==="week"?" · "+b.staffName:""}</small></button>)}
              {c.date>=today && c.date<=shiftDate(today,data.business.maxDays) && (!c.staffId || data.staff.some(p=>p.id===c.staffId&&p.active)) && !active.some(b=>b.date===c.date&&(!c.staffId||b.staffId===c.staffId)&&Number(b.time.slice(0,2))===hour) && <button type="button" className="bp-calendar-add" aria-label={`Новая запись ${prettyDate(c.date)}, ${String(hour).padStart(2,"0")}:00, ${c.title}`} title="Создать запись в этот день" onClick={()=>onCreate({date:c.date,staffId:c.staffId||undefined,time:String(hour).padStart(2,"0")+":00"})}><Plus size={14}/></button>}

            </div>)}
          </div>)}
        </div>
      </div>
      <div className="bp-calendar-footer">
        <span>
          {displayed} визитов · {data.business.timezone}
        </span>
        <div className="bp-legend">
          <Status status="confirmed" />
          <Status status="completed" />
          <Status status="no-show" />
        </div>
      </div>
    </section>
  );
}

export function ServicesView({
  data,
  onEdit,
  onCreate,
}: {
  data: AdminData;
  onEdit: (x: Service) => void;
  onCreate: () => void;
}) {
  return (
    <section className="bp-panel">
      <div className="bp-panel-head">
        <div>
          <h2>Каталог услуг</h2>
          <p>
            {data.services.filter((s) => s.active).length} активных из{" "}
            {data.services.length}
          </p>
        </div>
      </div>
      {data.services.length === 0 ? (
        <Empty title="Добавьте первую услугу">
          <button className="bp-button bp-primary" onClick={onCreate}>
            <Plus size={16} />
            Добавить услугу
          </button>
        </Empty>
      ) : (
        <div className="bp-table-wrap">
          <table className="bp-table">
            <thead>
              <tr>
                <th>Название</th>
                <th>Стоимость</th>
                <th>Длительность</th>
                <th>Специалисты</th>
                <th>Статус</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {[...data.services]
                .sort((a, b) => a.sortOrder - b.sortOrder)
                .map((s) => (
                  <tr key={s.id}>
                    <td>
                      <b>{s.name}</b>
                      <small className="bp-truncate">{s.description}</small>
                    </td>
                    <td>
                      <b>{money(s.price, data.business.currency)}</b>
                    </td>
                    <td>
                      {s.duration} мин
                      {s.buffer > 0 && <small>+ {s.buffer} мин</small>}
                    </td>
                    <td>
                      {
                        data.staff.filter((p) => p.serviceIds.includes(s.id))
                          .length
                      }
                    </td>
                    <td>
                      <span
                        className={
                          "bp-status " +
                          (s.active ? "bp-completed" : "bp-cancelled")
                        }
                      >
                        <i />
                        {s.active ? "Активна" : "Архив"}
                      </span>
                    </td>
                    <td>
                      <button
                        className="bp-icon"
                        aria-label={"Редактировать " + s.name}
                        onClick={() => onEdit(s)}
                      >
                        <Edit3 size={18} />
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function StaffView({
  data,
  onEdit,
  onCreate,
}: {
  data: AdminData;
  onEdit: (x: Staff) => void;
  onCreate: () => void;
}) {
  if (!data.staff.length)
    return (
      <section className="bp-panel">
        <Empty title="В команде пока нет сотрудников">
          <button className="bp-button bp-primary" onClick={onCreate}>
            <Plus size={16} />
            Добавить сотрудника
          </button>
        </Empty>
      </section>
    );
  return (
    <div className="bp-staff-cards">
      {data.staff.map((p) => (
        <article className="bp-panel bp-staff-card" key={p.id}>
          <div className="bp-staff-top">
            <span className="bp-avatar bp-large-avatar">
              {initials(p.name)}
            </span>
            <span
              className={
                "bp-status " + (p.active ? "bp-completed" : "bp-cancelled")
              }
            >
              <i />
              {p.active ? "Активен" : "Неактивен"}
            </span>
          </div>
          <h2>{p.name}</h2>
          <p>{p.title}</p>
          {p.bio && <p className="bp-staff-bio">{p.bio}</p>}
          <dl>
            <div>
              <dt>Услуги</dt>
              <dd>{p.serviceIds.length}</dd>
            </div>
            <div>
              <dt>Рабочих дней</dt>
              <dd>{new Set(p.hours.map((h) => h.weekday)).size} / 7</dd>
            </div>
            <div>
              <dt>Исключения</dt>
              <dd>{p.timeOff.length}</dd>
            </div>
          </dl>
          <button className="bp-button" onClick={() => onEdit(p)}>
            <Edit3 size={16} /> Редактировать
          </button>
        </article>
      ))}
    </div>
  );
}

export function CustomersView({
  data,
  onSelect,
}: {
  data: AdminData;
  onSelect: (b: Booking) => void;
}) {
  const [query, setQuery] = useState(""),
    [page, setPage] = useState(1),
    [selected, setSelected] = useState<Customer | null>(null);
  const entries = data.customers.filter((c) =>
    [c.name, c.phone].some((v) =>
      v.toLowerCase().includes(query.toLowerCase()),
    ),
  );
  const pages = Math.max(1, Math.ceil(entries.length / perPage)),
    actual = Math.min(page, pages);
  return (
    <>
      <section className="bp-panel">
        <div className="bp-filters">
          <label className="bp-search">
            <Search size={18} />
            <input
              placeholder="Имя или телефон"
              aria-label="Поиск клиентов"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <span className="bp-help">{entries.length} клиентов</span>
        </div>
        {entries.length ? (
          <div className="bp-table-wrap">
            <table className="bp-table">
              <thead>
                <tr>
                  <th>Клиент</th>
                  <th>Телефон</th>
                  <th>Записей</th>
                  <th>Последний визит</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {entries
                  .slice((actual - 1) * perPage, actual * perPage)
                  .map((c) => (
                    <tr key={c.id}>
                      <td>
                        <div className="bp-person">
                          <span className="bp-avatar">{initials(c.name)}</span>
                          <b>{c.name}</b>
                        </div>
                      </td>
                      <td>{c.phone}</td>
                      <td>{c.bookingCount}</td>
                      <td>{c.lastVisit ? prettyDate(c.lastVisit) : "—"}</td>
                      <td>
                        <button
                          className="bp-icon"
                          aria-label={"История " + c.name}
                          onClick={() => setSelected(c)}
                        >
                          <ChevronRight size={19} />
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Клиенты не найдены" />
        )}
        <div className="bp-pagination">
          <span>{entries.length} контактов</span>
          <div>
            <button
              className="bp-icon"
              disabled={actual <= 1}
              onClick={() => setPage(actual - 1)}
              aria-label="Назад"
            >
              <ChevronLeft size={18} />
            </button>
            {actual} / {pages}
            <button
              className="bp-icon"
              disabled={actual >= pages}
              onClick={() => setPage(actual + 1)}
              aria-label="Вперёд"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </section>
      {selected && (
        <Dialog
          title={selected.name}
          subtitle={selected.phone + " · История записей"}
          onClose={() => setSelected(null)}
          wide
        >
          <div className="bp-customer-history">
            {selected.bookings.map((b) => (
              <button
                className="bp-history-row"
                key={b.id}
                onClick={() => {
                  setSelected(null);
                  onSelect(b);
                }}
              >
                <div>
                  <b>{b.serviceName}</b>
                  <small>
                    {prettyDate(b.date)} · {b.time}
                  </small>
                </div>
                <Status status={b.status} />
                <ChevronRight size={17} />
              </button>
            ))}
            {selected.bookings.length === 0 && <Empty />}
          </div>
        </Dialog>
      )}
    </>
  );
}
