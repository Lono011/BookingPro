import { ArrowUpRight, Clock3, CalendarCheck } from "lucide-react";
import Link from "next/link";
import type { Service, Staff } from "@/lib/types";
import { initials, money } from "./utils";
import SafeImage from "./SafeImage";

export function ServiceList({
  services,
  currency,
}: {
  services: Service[];
  currency: string;
}) {
  if (!services.length)
    return <p className="p-empty">Услуги пока не опубликованы.</p>;
  return (
    <div className="p-service-list">
      {services.map((service) => (
        <article key={service.id} className="p-service-row">
          <div className="p-service-body">
            <h3>{service.name}</h3>
            <p>{service.description}</p>
          </div>
          <span className="p-service-time">
            <Clock3 size={15} /> {service.duration} мин
          </span>
          <strong className="p-service-price">
            {money(service.price, currency)}
          </strong>
          <Link
            className="p-icon-link"
            href={`/booking?serviceId=${encodeURIComponent(service.id)}`}
            aria-label={`Записаться: ${service.name}`}
          >
            <ArrowUpRight size={20} />
          </Link>
        </article>
      ))}
    </div>
  );
}

export function StaffList({
  staff,
  services,
}: {
  staff: Staff[];
  services: Service[];
}) {
  if (!staff.length)
    return <p className="p-empty">Специалисты пока не добавлены.</p>;
  return (
    <div className="p-staff-grid">
      {staff.map((person) => (
        <article className={`p-staff-card${person.avatarUrl ? " p-staff-card-has-avatar" : ""}`} key={person.id}>
          {person.avatarUrl && <div className="p-staff-avatar">
            <SafeImage
              src={person.avatarUrl}
              className="p-staff-photo"
              fallback={
                <span aria-hidden="true">{initials(person.name)}</span>
              }
            />
          </div>}
          <div className="p-staff-card-content">
            <p className="p-staff-title">{person.title}</p>
            <h3>{person.name}</h3>
            <p className="p-staff-bio">{person.bio}</p>
            <div className="p-staff-services">
              {services
                .filter((s) => person.serviceIds.includes(s.id))
                .map((s) => (
                  <span key={s.id}>{s.name}</span>
                ))}
            </div>
            <Link
              href={`/booking?staffId=${encodeURIComponent(person.id)}`}
              className="p-text-link"
            >
              <CalendarCheck size={16} /> Выбрать специалиста{" "}
              <ArrowUpRight size={15} />
            </Link>
          </div>
        </article>
      ))}
    </div>
  );
}
