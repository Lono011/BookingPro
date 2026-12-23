import Link from 'next/link';
export default function NotFound() {
  return <main className="release-message"><span>BookingPro</span><h1>Страница не найдена</h1><p>Проверьте адрес или вернитесь к онлайн-записи.</p><Link href="/">На главную</Link></main>;
}
