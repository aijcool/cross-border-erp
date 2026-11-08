import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { I18nProvider, type Locale } from "@/i18n/context";
import { ToastProvider } from "@/components/ui";

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (locale !== "zh" && locale !== "en") notFound();
  return <I18nProvider locale={locale as Locale}><ToastProvider>{children}</ToastProvider></I18nProvider>;
}
