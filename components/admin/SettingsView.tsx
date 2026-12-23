"use client";
import { useState, type FormEvent } from "react";
import { LogOut, Send, ShieldCheck } from "lucide-react";
import type { Business } from "@/lib/types";
import { api, ErrorBox } from "./shared";

export interface Session {
  authenticated: boolean;
  mode: "local" | "connected";
  email?: string;
  telegramConfigured?: boolean;
}
export function SettingsView({
  business,
  session,
  onSaved,
  onLogout,
}: {
  business: Business;
  session: Session;
  onSaved: () => void;
  onLogout: () => void;
}) {
  const [value, setValue] = useState({ ...business }),
    [tab, setTab] = useState("general"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const change = <K extends keyof Business>(key: K, v: Business[K]) =>
    setValue((prev) => ({ ...prev, [key]: v }));
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      await api("/api/admin/settings", "POST", value);
      onSaved();
      setMessage("Настройки сохранены");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось сохранить");
    } finally {
      setBusy(false);
    }
  }
  async function test() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api("/api/admin/telegram/test", "POST", {});
      setMessage("Тестовое сообщение отправлено");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось отправить");
    } finally {
      setBusy(false);
    }
  }
  const tabs = [
    ["general", "Общие"],
    ["brand", "Брендинг"],
    ["booking", "Бронирование"],
    ["telegram", "Telegram"],
    ["security", "Безопасность"],
  ];
  return (
    <section className="bp-panel bp-settings">
      <div className="bp-tabs bp-settings-tabs">
        {tabs.map(([key, title]) => (
          <button
            type="button"
            className={tab === key ? "active" : ""}
            key={key}
            onClick={() => {
              setTab(key);
              setError("");
              setMessage("");
            }}
          >
            {title}
          </button>
        ))}
      </div>
      <form className="bp-form bp-settings-form" onSubmit={submit}>
        {tab === "general" && (
          <>
            <div className="bp-settings-title">
              <h2>Информация о бизнесе</h2>
              <p>Эти сведения отображаются на клиентском сайте.</p>
            </div>
            <label>
              Название
              <input
                required
                maxLength={100}
                value={value.name}
                onChange={(e) => change("name", e.target.value)}
              />
            </label>
            <label>
              Описание
              <textarea
                rows={4}
                maxLength={1000}
                value={value.description}
                onChange={(e) => change("description", e.target.value)}
              />
            </label>
            <div className="bp-form-grid">
              <label>
                Телефон
                <input
                  type="tel"
                  value={value.phone}
                  onChange={(e) => change("phone", e.target.value)}
                />
              </label>
              <label>
                Адрес
                <input
                  value={value.address}
                  onChange={(e) => change("address", e.target.value)}
                />
              </label>
              <label>
                Часовой пояс (IANA)
                <input
                  required
                  value={value.timezone}
                  onChange={(e) => change("timezone", e.target.value)}
                  placeholder="Asia/Yekaterinburg"
                />
              </label>
              <label>
                Валюта (ISO)
                <input
                  required
                  maxLength={3}
                  minLength={3}
                  value={value.currency}
                  onChange={(e) =>
                    change("currency", e.target.value.toUpperCase())
                  }
                />
              </label>
            </div>
          </>
        )}
        {tab === "brand" && (
          <>
            <div className="bp-settings-title">
              <h2>Оформление сайта</h2>
              <p>Настройте фирменный стиль без изменения исходного кода.</p>
            </div>
            <label>
              Ссылка на логотип
              <input
                type="url"
                value={value.logoUrl || ""}
                onChange={(e) => change("logoUrl", e.target.value)}
                placeholder="https://..."
              />
            </label>
            <label>
              Акцентный цвет
              <div className="bp-color">
                <input
                  type="color"
                  value={value.accentColor}
                  onChange={(e) => change("accentColor", e.target.value)}
                />
                <input
                  required
                  pattern="#[a-fA-F0-9]{6}"
                  value={value.accentColor}
                  onChange={(e) => change("accentColor", e.target.value)}
                />
              </div>
            </label>
            <p className="bp-help">
              Название и основной текст можно изменить во вкладке «Общие».
            </p>
          </>
        )}
        {tab === "booking" && (
          <>
            <div className="bp-settings-title">
              <h2>Правила онлайн-записи</h2>
              <p>
                Параметры, определяющие доступность времени и отмену визита.
              </p>
            </div>
            <div className="bp-form-grid">
              <label>
                Предварительное время, мин
                <input
                  type="number"
                  min={0}
                  max={10080}
                  required
                  value={value.leadMinutes}
                  onChange={(e) =>
                    change("leadMinutes", Number(e.target.value))
                  }
                />
              </label>
              <label>
                Горизонт записи, дней
                <input
                  type="number"
                  min={1}
                  max={365}
                  required
                  value={value.maxDays}
                  onChange={(e) => change("maxDays", Number(e.target.value))}
                />
              </label>
              <label>
                Временной шаг, мин
                <input
                  type="number"
                  min={5}
                  max={120}
                  required
                  value={value.slotMinutes}
                  onChange={(e) =>
                    change("slotMinutes", Number(e.target.value))
                  }
                />
              </label>
              <label>
                Отмена не позднее, ч
                <input
                  type="number"
                  min={0}
                  max={720}
                  required
                  value={value.cancelHours}
                  onChange={(e) =>
                    change("cancelHours", Number(e.target.value))
                  }
                />
              </label>
            </div>
          </>
        )}
        {tab === "telegram" && (
          <>
            <div className="bp-settings-title">
              <h2>Уведомления в Telegram</h2>
              <p>
                Подтверждения и напоминания для клиентов, сообщения о визитах
                для администратора.
              </p>
            </div>
            <div className="bp-integration">
              <span className="bp-integration-icon">
                <Send size={25} />
              </span>
              <div>
                <b>Telegram Bot API</b>
                <p>
                  {session.telegramConfigured
                    ? "Бот настроен. Отправьте тестовое сообщение, чтобы проверить связь."
                    : "Подключите бота через Connect-Telegram.bat для локальной работы."}
                </p>
              </div>
              <span
                className={
                  "bp-status " +
                  (session.telegramConfigured ? "bp-completed" : "bp-cancelled")
                }
              >
                <i />
                {session.telegramConfigured ? "Настроено" : "Не настроено"}
              </span>
            </div>
            <label className="bp-check">
              <input
                type="checkbox"
                checked={value.remindersEnabled ?? true}
                onChange={(e) => change("remindersEnabled", e.target.checked)}
              />{" "}
              Включить напоминания клиентам
            </label>
            <p className="bp-help">
              При локальном запуске бот работает через polling; на сервере используйте webhook.
              Токен не хранится в браузере.
            </p>
            <button
              className="bp-button"
              type="button"
              disabled={!session.telegramConfigured || busy}
              onClick={test}
            >
              <Send size={16} /> Отправить тестовое сообщение
            </button>
          </>
        )}
        {tab === "security" && (
          <>
            <div className="bp-settings-title">
              <h2>Учётная запись</h2>
              <p>Управление текущей административной сессией.</p>
            </div>
            <div className="bp-integration">
              <span className="bp-integration-icon">
                <ShieldCheck size={25} />
              </span>
              <div>
                <b>{session.email || "Администратор"}</b>
                <p>
                  {session.mode === "connected"
                    ? "Связанный режим Supabase"
                    : "Локальный деморежим"}
                </p>
              </div>
            </div>
            <p className="bp-help">
              Храните пароль в безопасном месте, не публикуйте секреты в
              репозитории и завершайте сессию на общедоступном компьютере.
            </p>
            <button className="bp-button" type="button" onClick={onLogout}>
              <LogOut size={17} /> Выйти из аккаунта
            </button>
          </>
        )}
        {error && <ErrorBox>{error}</ErrorBox>}
        {message && (
          <p className="bp-success" role="status">
            {message}
          </p>
        )}
        {tab !== "security" && (
          <footer className="bp-dialog-foot">
            <button
              type="submit"
              className="bp-button bp-primary"
              disabled={busy}
            >
              {busy ? "Сохранение…" : "Сохранить изменения"}
            </button>
          </footer>
        )}
      </form>
    </section>
  );
}
