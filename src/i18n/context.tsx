"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from "react";
import { en } from "./en";
import { zh, type MessageKey } from "./zh";

export type Locale = "zh" | "en";
type Currency = "CNY" | "NGN";
type Variables = Record<string, string | number>;

interface I18nValue {
  locale: Locale;
  t: (key: MessageKey, variables?: Variables) => string;
  formatNumber: (value: string | number, maximumFractionDigits?: number) => string;
  formatMoney: (value: string | number, currency?: Currency) => string;
  formatDate: (value: string | Date, includeTime?: boolean) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  useEffect(() => { document.documentElement.lang = locale; }, [locale]);
  const t = useCallback((key: MessageKey, variables?: Variables) => {
    let message: string = (locale === "zh" ? zh : en)[key];
    if (variables) {
      for (const [name, value] of Object.entries(variables)) {
        message = message.replaceAll(`{${name}}`, String(value));
      }
    }
    return message;
  }, [locale]);

  const value = useMemo<I18nValue>(() => ({
    locale,
    t,
    formatNumber: (input, maximumFractionDigits = 6) => {
      const number = Number(input);
      return Number.isFinite(number)
        ? new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en-US", { maximumFractionDigits }).format(number)
        : "—";
    },
    formatMoney: (input, currency = "CNY") => {
      const number = Number(input);
      return Number.isFinite(number)
        ? new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en-US", {
            style: "currency", currency, currencyDisplay: "code", minimumFractionDigits: 2, maximumFractionDigits: 2,
          }).format(number)
        : "—";
    },
    formatDate: (input, includeTime = false) => {
      const date = input instanceof Date ? input : new Date(input);
      if (Number.isNaN(date.getTime())) return "—";
      return new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en-US", {
        year: "numeric", month: "short", day: "2-digit", timeZone: "UTC",
        ...(includeTime ? { hour: "2-digit", minute: "2-digit" } : {}),
      }).format(date);
    },
  }), [locale, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n must be used inside I18nProvider");
  return context;
}
