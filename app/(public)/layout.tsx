import { getPublicData } from "@/lib/data";
import { Brand, PublicHeader } from "@/components/public/Header";
import Link from "next/link";
import type { ReactNode } from "react";
import "../public.css";
import "../organic.css";

export const dynamic = "force-dynamic";
export default async function PublicLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { business } = await getPublicData();
  const productBrand = { ...business, name: "BookingPro", logoUrl: undefined };
  return (
    <div className="public-shell">
      <a className="p-skip-link" href="#public-main">
        К основному содержимому
      </a>
      <PublicHeader business={productBrand} />
      <main className="public-main" id="public-main">
        {children}
      </main>
      <footer className="public-footer">
        <div className="public-container public-footer-main">
          <div><Brand name="BookingPro" /></div>
          <div className="public-footer-links">
            <Link href="/privacy">Конфиденциальность</Link>
            <Link href="/admin">Для сотрудников</Link>
          </div>
        </div>
        <div className="public-container public-footer-bottom">
          <span>© {new Date().getFullYear()} BookingPro</span>
        </div>
      </footer>
    </div>
  );
}
