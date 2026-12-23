'use client';
import Link from 'next/link';
export default function ErrorPage({ reset }: { error: Error & { digest?: string }, reset: () => void }) {
  return <main className="release-message"><span>BookingPro</span><h1>Не удалось загрузить страницу</h1><p>Попробуйте ещё раз. Если ошибка повторится, обратитесь к администратору.</p><button onClick={reset}>Повторить попытку</button><Link href="/">На главную</Link></main>;
}
