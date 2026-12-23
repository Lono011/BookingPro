import BookingSuccess from "@/components/public/BookingSuccess";
export const metadata = {
  title: "Подтверждение записи",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <BookingSuccess />;
}
