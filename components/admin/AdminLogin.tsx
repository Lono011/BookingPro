"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
} from "lucide-react";
import { api, Brand, ErrorBox } from "./shared";

export function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [visible, setVisible] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/admin/login", "POST", { email, password });
      router.replace("/admin");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось войти");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="bp-login">
      <section className="bp-login-form">
        <div className="bp-login-top">
          <Brand />
          <Link href="/" className="bp-muted-link">
            <ArrowLeft size={16} /> На сайт
          </Link>
        </div>
        <div className="bp-login-content">
          <h1>Вход в систему</h1>
          <p>Войдите с учётной записью администратора.</p>
          <form className="bp-form" onSubmit={submit}>
            <label>
              Электронная почта
              <input
                type="email"
                placeholder="name@company.ru"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label>
              Пароль
              <div className="bp-password">
                <input
                  type={visible ? "text" : "password"}
                  placeholder="Введите пароль"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="bp-icon"
                  aria-label={visible ? "Скрыть пароль" : "Показать пароль"}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </label>
            {error && <ErrorBox>{error}</ErrorBox>}
            <button className="bp-button bp-primary" disabled={busy}>
              {busy ? "Вход…" : "Войти"}
              <ArrowRight size={17} />
            </button>
          </form>
          <p className="bp-login-help">
            Учётная запись создаётся владельцем бизнеса. Для доступа обратитесь
            к администратору.
          </p>
        </div>
        <span className="bp-login-footer">
          © BookingPro · Панель управления
        </span>
      </section>
    </main>
  );
}
