"use client";
import type { Business, Service, Slot } from "@/lib/types";
import { ArrowRight, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { dateLabel, money, shiftDay, todayInZone } from "./utils";
export default function QuickBooking({
  business,
  services,
}: {
  business: Business;
  services: Service[];
}) {
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const today = todayInZone(business.timezone);
  const [date, setDate] = useState(today);
  const autoPick = useRef(true);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selected, setSelected] = useState<Slot | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  useEffect(() => {
    if (!serviceId) return;
    const controller = new AbortController();
    fetch(
      `/api/public/availability?${new URLSearchParams({ serviceId, staffId: "any", date })}`,
      { signal: controller.signal, cache: "no-store" },
    )
      .then(async (res) => {
        if (!res.ok) throw new Error("Ошибка");
        return res.json();
      })
      .then((result) => {
        if (controller.signal.aborted) return;
        const available: Slot[] = result.slots ?? [];
        if (autoPick.current && !available.length && date < shiftDay(today, Math.min(6, business.maxDays))) {
          setDate(shiftDay(date, 1));
          return;
        }
        autoPick.current = false;
        setSlots(available);
        setStatus("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("error");
      });
    return () => controller.abort();
  }, [serviceId, date, today, business.maxDays]);
  const uniqueSlots = slots.filter(
    (slot, index) =>
      slots.findIndex((other) => other.time === slot.time) === index,
  );
  const service = services.find((item) => item.id === serviceId);
  const params = new URLSearchParams({ serviceId, date });
  if (selected) {
    params.set("staffId", selected.staffId);
    params.set("time", selected.time);
  }
  return (
    <section className="p-quick-booking studio-quick" aria-label="Быстрая онлайн-запись">
      <div className="studio-quick-caption"><h2>Свободное<br />время</h2><p>Выберите услугу, дату и время</p></div>
      <div className="studio-quick-workspace">
        <div className="studio-quick-service">
          <label className="p-field-label" htmlFor="quick-service">Услуга</label>
          <div className="p-custom-select">
            <select id="quick-service" className="p-input" value={serviceId} disabled={!services.length} onChange={(event)=>{
              autoPick.current=true;setDate(today);setStatus("loading");setSlots([]);setSelected(null);setServiceId(event.target.value);
            }}>
              {!services.length && <option value="">Нет услуг</option>}
              {services.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <ChevronDown size={16}/>
          </div>
          {service && <div className="p-quick-meta"><span>{service.duration} мин</span><strong>{money(service.price,business.currency)}</strong></div>}
        </div>
        <div className="studio-quick-date">
          <div className="p-quick-label-line"><span className="p-field-label">Дата</span><span>{dateLabel(date,{month:"long"})}</span></div>
          <div className="p-quick-days">
            {Array.from({length:Math.min(7,business.maxDays+1)},(_,i)=>shiftDay(today,i)).map(day=><button key={day} type="button" className={"p-quick-day"+(day===date?" p-selected":"")} aria-pressed={day===date} aria-label={dateLabel(day)} onClick={()=>{
              autoPick.current=false;if(day!==date){setStatus("loading");setSlots([]);setSelected(null);setDate(day)}
            }}><span>{dateLabel(day,{weekday:"short"}).replace(".","")}</span><strong>{Number(day.slice(-2))}</strong></button>)}
          </div>
        </div>
        <div className="studio-quick-time">
          <div className="p-quick-label-line"><span className="p-field-label">Свободное время</span><span>{status==="ready"&&uniqueSlots.length?`${Math.min(6, uniqueSlots.length)} из ${uniqueSlots.length}`:""}</span></div>
          {status==="loading"&&serviceId && <div className="p-quick-times">{Array.from({length:6},(_,i)=><div key={i} className="p-skeleton p-skeleton-slot"/>)}</div>}
          {(!serviceId||status==="error"||(status==="ready"&&!uniqueSlots.length))&&<p className="p-quick-message">{!serviceId?"Нет опубликованных услуг.":status==="error"?"Не удалось загрузить время.":"Нет мест на эту дату."}</p>}
          {status==="ready"&&uniqueSlots.length>0&&<div className="p-quick-times">{uniqueSlots.slice(0,6).map(slot=><button type="button" key={slot.time} className={"p-time-button"+(selected?.time===slot.time?" p-selected":"")} aria-pressed={selected?.time===slot.time} onClick={()=>setSelected(slot)}>{slot.time}</button>)}</div>}
        </div>
      </div>
      {!!serviceId&&<div className="studio-quick-footer"><span>{selected?`Выбрано: ${dateLabel(date,{day:"numeric",month:"long"})}, ${selected.time}`:"Можно выбрать другое доступное время"}</span><Link href={`/booking?${params}`} className="p-btn p-quick-submit">{selected?"Проверить визит":"Все интервалы"} <ArrowRight size={17}/></Link></div>}
    </section>
  );
}
