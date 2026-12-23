import { getPublicData } from "@/lib/data";
import { runtimeConfig } from "@/lib/runtime-config";
import BookingFlow from "@/components/public/BookingFlow";
export const metadata = { title: "Онлайн-запись" };
export default async function BookingPage({
  searchParams,
}: {
  searchParams: Promise<{
    serviceId?: string;
    staffId?: string;
    date?: string;
    time?: string;
  }>;
}) {
  const [data, params] = await Promise.all([getPublicData(), searchParams]);
  return (
    <BookingFlow
      portfolioDemo={runtimeConfig().portfolioDemo}
      business={data.business}
      services={data.services}
      staff={data.staff}
      initial={{
        serviceId:
          typeof params.serviceId === "string" ? params.serviceId : undefined,
        staffId:
          typeof params.staffId === "string" ? params.staffId : undefined,
        date: typeof params.date === "string" ? params.date : undefined,
        time: typeof params.time === "string" ? params.time : undefined,
      }}
    />
  );
}
