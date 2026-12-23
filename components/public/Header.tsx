"use client";
import { ArrowUpRight, Menu, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import type { Business } from "@/lib/types";
import SafeImage from "./SafeImage";
export function Brand({ name, logoUrl }: { name: string; logoUrl?: string }) {
  return (
    <Link href="/" className="public-brand" aria-label={name + " — главная"}>
      <SafeImage
        className="public-brand-image"
        src={logoUrl}
        fallback={null}
      />
      <span>{name}</span>
    </Link>
  );
}
export function PublicHeader({
  business,
}: {
  business: Business;
}) {
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  return (
    <>
      <header className="public-header" onKeyDown={(event) => { if (event.key === "Escape" && open) { setOpen(false); menuButton.current?.focus(); } }}>
        <div className="public-container public-header-inner">
          <Brand name={business.name} logoUrl={business.logoUrl} />
          <nav
            className={open ? "public-nav public-nav-open" : "public-nav"}
            id="public-navigation" aria-label="Основная навигация"
          >
            <Link onClick={() => setOpen(false)} href="/booking">
              Запись
            </Link>
            <Link onClick={() => setOpen(false)} href="/#contacts">
              Контакты
            </Link>
          </nav>
          <div className="public-header-actions">
            <Link href="/booking" className="p-btn p-btn-small">
              Записаться <ArrowUpRight size={16} />
            </Link>
            <button
              type="button"
              className="public-menu-btn"
              ref={menuButton}
              aria-controls="public-navigation"
              aria-expanded={open}
              aria-label={open ? "Закрыть меню" : "Открыть меню"}
              onClick={() => setOpen(!open)}
            >
              {open ? <X size={23} /> : <Menu size={23} />}
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
