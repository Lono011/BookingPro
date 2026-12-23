import Link from "next/link";
import { ArrowUpRight, MapPin, Phone } from "lucide-react";
import { getPublicData } from "@/lib/data";
import QuickBooking from "@/components/public/QuickBooking";
import PublicMotion from "@/components/public/PublicMotion";

export default async function HomePage() {
  const { business, services } = await getPublicData();
  const hasContacts = Boolean(business.address?.trim() || business.phone?.trim());

  return (
    <>
      <PublicMotion />
      <section className="organic-hero" aria-labelledby="organic-hero-title">
        <div className="public-container organic-hero-grid">
          <div className="organic-hero-content" data-motion="reveal">
            <div className="organic-eyebrow">BOOKINGPRO <span className="organic-eyebrow-slash">/</span> ОНЛАЙН-ЗАПИСЬ</div>
            <h1 id="organic-hero-title" className="organic-hero-title">
              Запись<br />
              <span className="organic-hero-highlight">в студию<svg viewBox="0 0 310 38" preserveAspectRatio="none" aria-hidden="true"><path d="M4 23C70 9 170 9 304 15" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" /></svg></span><span className="organic-title-dot">.</span>
            </h1>
            <p className="organic-hero-desc">Выберите услугу, специалиста и свободное время.</p>
            <Link className="p-btn organic-main-cta" href="#quick-booking">Выбрать время <ArrowUpRight size={20} aria-hidden="true" /></Link>
          </div>
          <div className="organic-hero-visual" id="quick-booking" data-motion="reveal">
            <div className="organic-booking-card">
              <QuickBooking business={business} services={services} />
            </div>
          </div>
        </div>
      </section>

      <section className="organic-contacts" id="contacts" aria-labelledby="organic-contacts-title">
        <div className="public-container organic-contact-layout" data-motion="reveal">
          <h2 id="organic-contacts-title">Контакты<span className="organic-title-dot">.</span></h2>
          <div className="organic-contact-information">
            {business.address?.trim() && (
              <div className="organic-contact-line"><MapPin size={20} aria-hidden="true" /><span>{business.address}</span></div>
            )}
            {business.phone?.trim() && (
              <a className="organic-contact-line" href={`tel:${business.phone.replace(/[^+\d]/g, "")}`}><Phone size={20} aria-hidden="true" /><span>{business.phone}</span></a>
            )}
            {!hasContacts && <p className="organic-contact-unset">Контактные данные пока не указаны.</p>}
          </div>
        </div>
      </section>
    </>
  );
}
