"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  CalendarRange,
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  Scissors,
  Settings,
  Sun,
  Users,
  UserRound,
  X,
} from "lucide-react";
import type { AdminData, Booking, Service, Staff } from "@/lib/types";
import {
  api,
  ApiError,
  Brand,
  ErrorBox,
  Pending,
  Toast,
} from "./shared";
import { BookingDetails, BookingEditor, type BookingPreset } from "./BookingForms";
import { ServiceForm, StaffForm } from "./CatalogForms";
import {
  BookingsView,
  CalendarView,
  CustomersView,
  Overview,
  ServicesView,
  StaffView,
} from "./Views";
import { SettingsView, type Session } from "./SettingsView";

type Section =
  | "overview"
  | "bookings"
  | "calendar"
  | "services"
  | "staff"
  | "customers"
  | "settings";
type Modal =
  | { kind: "new"; preset?: BookingPreset }
  | { kind: "booking"; booking: Booking }
  | { kind: "service"; service?: Service }
  | { kind: "staff"; person?: Staff };
const navigation = [
  {
    label: "Запись",
    items: [
      { key: "overview", name: "Рабочий день", url: "/admin", icon: LayoutDashboard },
      { key: "calendar", name: "Календарь", url: "/admin/calendar", icon: CalendarRange },
      { key: "bookings", name: "Все записи", url: "/admin/bookings", icon: ClipboardList },
    ],
  },
  {
    label: "Справочники",
    items: [
      {
        key: "services",
        name: "Услуги",
        url: "/admin/services",
        icon: Scissors,
      },
      { key: "staff", name: "Команда", url: "/admin/staff", icon: UserRound },
      {
        key: "customers",
        name: "Клиенты",
        url: "/admin/customers",
        icon: Users,
      },
    ],
  },
  {
    label: "Система",
    items: [
      {
        key: "settings",
        name: "Настройки",
        url: "/admin/settings",
        icon: Settings,
      },
    ],
  },
];
const labels: Record<Section, [string, string]> = {
  overview: ["Рабочий день", "Расписание и предстоящие визиты."],
  bookings: ["Записи", "Управление визитами и статусами бронирования."],
  calendar: ["Календарь", "Рабочее расписание и записи команды."],
  services: ["Услуги", "Настройка стоимости, длительности и доступности."],
  staff: ["Команда", "Специалисты, рабочие часы и исключения."],
  customers: ["Клиенты", "Контакты и история визитов."],
  settings: ["Настройки", "Параметры бизнеса, бронирования и интеграций."],
};

const themeKey = "bookingpro-theme";
const subscribeTheme = (listener: () => void) => {
  window.addEventListener("storage", listener);
  window.addEventListener("bp-theme-change", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener("bp-theme-change", listener);
  };
};
const themeSnapshot = () => {
  try {
    return localStorage.getItem(themeKey) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
};
const serverTheme = () => "light";

export function AdminApp({ section }: { section: Section }) {
  const router = useRouter();
  const theme = useSyncExternalStore(
    subscribeTheme,
    themeSnapshot,
    serverTheme,
  );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  function toggleTheme() {
    try {
      localStorage.setItem(themeKey, theme === "dark" ? "light" : "dark");
      window.dispatchEvent(new Event("bp-theme-change"));
    } catch {
      /* Preferences unavailable in restricted browsers. */
    }
  }
  const [session, setSession] = useState<Session | null>(null),
    [data, setData] = useState<AdminData | null>(null),
    [error, setError] = useState(""),
    [toast, setToast] = useState(""),
    [modal, setModal] = useState<Modal | null>(null),
    [navOpen, setNavOpen] = useState(false),
    [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    try {
      setError("");
      const r = await api<AdminData>("/api/admin/data");
      setData(r);
    } catch (e) {
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
        router.replace("/admin/login");
        return;
      }
      setError(e instanceof Error ? e.message : "Ошибка загрузки");
    }
  }, [router]);
  useEffect(() => {
    let canceled = false;
    api<Session>("/api/admin/session")
      .then(async (s) => {
        if (canceled) return;
        if (!s.authenticated) {
          router.replace("/admin/login");
          return;
        }
        setSession(s);
        await refresh();
      })
      .catch((e) => {
        if (!canceled) {
          if (e instanceof ApiError && e.status === 401)
            router.replace("/admin/login");
          else setError(e.message);
        }
      })
      .finally(() => {
        if (!canceled) setLoading(false);
      });
    return () => {
      canceled = true;
    };
  }, [router, refresh]);
  const closeModal = () => setModal(null);
  const closeToast = useCallback(() => setToast(""), []);
  async function saved() {
    setModal(null);
    setToast("Изменения сохранены");
    await refresh();
  }
  async function logout() {
    try {
      await api("/api/admin/logout", "POST", {});
      setData(null);
      router.replace("/admin/login");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка выхода");
    }
  }
  const selectBooking = (booking: Booking) =>
    setModal({ kind: "booking", booking });
  if (!session && !error)
    return (
      <main className="bp-loading-screen">
        <Brand />
        <Pending />
      </main>
    );
  if (!session && error)
    return (
      <main className="bp-loading-screen">
        <Brand />
        <ErrorBox>{error}</ErrorBox>
        <Link href="/admin/login" className="bp-button">
          Войти
        </Link>
      </main>
    );
  return (
    <div className="bp-shell">
      {navOpen && (
        <button
          className="bp-nav-backdrop"
          onClick={() => setNavOpen(false)}
          aria-label="Закрыть меню"
        />
      )}
      <aside className={"bp-sidebar" + (navOpen ? " open" : "")}>
        <div className="bp-sidebar-top">
          <Link href="/admin" aria-label="BookingPro, обзор">
            <Brand />
          </Link>
          <button
            className="bp-icon bp-sidebar-close"
            aria-label="Закрыть меню"
            onClick={() => setNavOpen(false)}
          >
            <X size={20} />
          </button>
        </div>
        <div className="bp-workspace">

          <div>
            <b>{data?.business.name || "Ваш бизнес"}</b>
            <small>Рабочее пространство</small>
          </div>
        </div>
        <nav className="bp-nav" aria-label="Административная навигация">
          {navigation.map((group) => (
            <div key={group.label}>
              <span className="bp-nav-label">{group.label}</span>
              {group.items.map(({ key, name, url, icon: Icon }) => (
                <Link
                  className={"bp-nav-link " + (key === section ? "active" : "")}
                  aria-current={key === section ? "page" : undefined}
                  href={url}
                  key={key}
                  onClick={() => setNavOpen(false)}
                >
                  <Icon size={19} strokeWidth={1.8} />
                  <span>{name}</span>

                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="bp-sidebar-bottom">
          <Link className="bp-nav-link" href="/" target="_blank">
            <ExternalLink size={17} />
            <span>Клиентский сайт</span>
            <ArrowUpRight size={14} />
          </Link>
          <div className="bp-user">
            <span className="bp-user-avatar">
              <UserRound size={19} />
            </span>
            <div>
              <b>Администратор</b>
              <small>{session?.email || "Рабочая сессия"}</small>
            </div>
            <button className="bp-icon" aria-label="Выйти" onClick={logout}>
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
      <main className="bp-main">
        <header className="bp-topbar">
          <div className="bp-breadcrumb">
            <button
              className="bp-icon bp-mobile-menu"
              aria-label="Открыть меню"
              onClick={() => setNavOpen(true)}
            >
              <Menu size={22} />
            </button>
            <b>{data?.business.name || "BookingPro"}</b>
          </div>
          <div className="bp-top-actions">
            <div className="bp-live-status">
              <i />
              {session?.mode === "local"
                ? "Локальный деморежим"
                : "Подключённая база"}
            </div>
            <button
              className="bp-icon"
              aria-label={theme === "dark" ? "Светлая тема" : "Тёмная тема"}
              title={theme === "dark" ? "Светлая тема" : "Тёмная тема"}
              onClick={toggleTheme}
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>
        <div className="bp-main-content">
          <div className="bp-page-head">
            <div>

              <h1>{labels[section][0]}</h1>

            </div>
            {["overview", "bookings", "calendar"].includes(section) && (
              <button
                className="bp-button bp-primary"
                onClick={() => setModal({ kind: "new" })}
                disabled={!data}
              >
                <Plus size={19} /> Новая запись
              </button>
            )}
            {section === "services" && (
              <button
                className="bp-button bp-primary"
                onClick={() => setModal({ kind: "service" })}
                disabled={!data}
              >
                <Plus size={19} /> Добавить услугу
              </button>
            )}
            {section === "staff" && (
              <button
                className="bp-button bp-primary"
                onClick={() => setModal({ kind: "staff" })}
                disabled={!data}
              >
                <Plus size={19} /> Добавить сотрудника
              </button>
            )}
          </div>
          {error && (
            <div className="bp-error-row">
              <ErrorBox>{error}</ErrorBox>
              <button className="bp-button" onClick={refresh}>
                Повторить
              </button>
            </div>
          )}
          {loading ? (
            <div className="bp-panel">
              <Pending />
            </div>
          ) : (
            data && (
              <>
                {section === "overview" && (
                  <Overview data={data} onSelect={selectBooking} />
                )}
                {section === "bookings" && (
                  <BookingsView data={data} onSelect={selectBooking} />
                )}
                {section === "calendar" && (
                  <CalendarView data={data} onSelect={selectBooking} onCreate={preset=>setModal({kind:"new",preset})} />
                )}
                {section === "services" && (
                  <ServicesView
                    data={data}
                    onEdit={(service) => setModal({ kind: "service", service })}
                    onCreate={() => setModal({ kind: "service" })}
                  />
                )}
                {section === "staff" && (
                  <StaffView
                    data={data}
                    onEdit={(person) => setModal({ kind: "staff", person })}
                    onCreate={() => setModal({ kind: "staff" })}
                  />
                )}
                {section === "customers" && (
                  <CustomersView data={data} onSelect={selectBooking} />
                )}
                {section === "settings" && session && (
                  <SettingsView
                    business={data.business}
                    session={session}
                    onSaved={saved}
                    onLogout={logout}
                  />
                )}
              </>
            )
          )}
        </div>
      </main>
      {data && modal?.kind === "new" && (
        <BookingEditor data={data} onClose={closeModal} onSaved={saved} preset={modal.preset} />
      )}
      {data && modal?.kind === "booking" && (
        <BookingDetails
          data={data}
          booking={modal.booking}
          onClose={closeModal}
          onSaved={saved}
        />
      )}
      {data && modal?.kind === "service" && (
        <ServiceForm
          data={data}
          service={modal.service}
          onClose={closeModal}
          onSaved={saved}
        />
      )}
      {data && modal?.kind === "staff" && (
        <StaffForm
          data={data}
          person={modal.person}
          onClose={closeModal}
          onSaved={saved}
        />
      )}
      {toast && <Toast text={toast} onClose={closeToast} />}
    </div>
  );
}
