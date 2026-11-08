import { redirect } from "next/navigation";
import { optionalAuth } from "@/lib/auth";

export default async function LocalePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const auth = await optionalAuth();
  if (!auth) redirect(`/${locale}/login`);
  redirect(`/${locale}/${auth.role === "SUPER_ADMIN" ? "admin" : "dashboard"}`);
}
