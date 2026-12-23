import { redirect } from "next/navigation";
import { session } from "@/lib/auth";
import { AdminApp } from "@/components/admin/AdminApp";

export default async function Page() {
  if (!(await session())) redirect("/admin/login");
  return <AdminApp section="customers" />;
}
