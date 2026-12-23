import { getPublicData } from "@/lib/data";
import { StaffList } from "@/components/public/Catalog";
import Link from "next/link";
export const metadata = { title: "Специалисты" };
export default async function TeamPage() {
  const { staff, services } = await getPublicData();
  return (
    <section className="public-container p-section p-inner-page">
      <Link href="/" className="p-breadcrumb">
        Главная / Специалисты
      </Link>
      <div className="p-section-head">
        <div>
          <h1>Наши специалисты</h1>
          <p>Выберите мастера и удобное время визита.</p>
        </div>
      </div>
      <StaffList staff={staff} services={services} />
    </section>
  );
}
