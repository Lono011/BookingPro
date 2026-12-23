'use client';
export default function GlobalError({ reset }: { error: Error & { digest?: string }, reset: () => void }) {
  return <html lang="ru"><body style={{ margin: 0, background: '#151514', color: '#f0eee8', fontFamily: 'Arial, sans-serif', padding: 'clamp(20px,7vw,80px)' }}><main style={{maxWidth: 620}}><b>BookingPro</b><h1>Сервис временно недоступен</h1><p>Попробуйте загрузить страницу позже.</p><button style={{padding: '12px 20px', cursor: 'pointer'}} onClick={reset}>Повторить попытку</button></main></body></html>;
}
