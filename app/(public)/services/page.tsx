import { getPublicData } from "@/lib/data";
import { ServiceList } from "@/components/public/Catalog";
import Link from "next/link";
export const metadata = { title: "Услуги и цены" };
export default async function ServicesPage() {
  const { business, services } = await getPublicData();
  return (
    <section className="public-container p-section p-inner-page">
      <Link href="/" className="p-breadcrumb">
        Главная / Услуги
      </Link>
      <div className="p-section-head">
        <div>
          <h1>Услуги и цены</h1>
          <p>Выберите подходящую услугу и запишитесь онлайн.</p>
        </div>
      </div>
      <ServiceList services={services} currency={business.currency} />
    </section>
  );
}
