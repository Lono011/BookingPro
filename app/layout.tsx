import type { Metadata } from "next";
import "./globals.css";
import { Shantell_Sans, Golos_Text } from "next/font/google";
const displayFont = Shantell_Sans({ subsets: ["cyrillic", "latin"], variable: "--font-organic-display", display: "swap" });
const bodyFont = Golos_Text({ subsets: ["cyrillic", "latin"], variable: "--font-organic-body", display: "swap" });
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { default: "BookingPro — онлайн-запись", template: "%s · BookingPro" },
  description: "Онлайн-запись на услуги и управление расписанием.",
  openGraph: {
    title: "BookingPro",
    description: "Удобная онлайн-запись для малого бизнеса",
    type: "website",
  },
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <body className={`${displayFont.variable} ${bodyFont.variable}`}>{children}</body>
    </html>
  );
}
