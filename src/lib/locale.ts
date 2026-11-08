export type Locale = "zh" | "en";

export function normalizeLocale(value: string | null | undefined): Locale | undefined {
  const locale = value?.trim().toLowerCase();
  if (!locale) return undefined;
  if (locale === "zh" || locale.startsWith("zh-")) return "zh";
  if (locale === "en" || locale.startsWith("en-")) return "en";
  return undefined;
}

export function localeFromRequest(request: Request): Locale {
  const url = new URL(request.url);
  const fromQuery = normalizeLocale(url.searchParams.get("locale"));
  if (fromQuery) return fromQuery;

  const segment = url.pathname.split("/").filter(Boolean)[0];
  const fromPath = normalizeLocale(segment);
  if (fromPath) return fromPath;

  const accepted = request.headers.get("accept-language")
    ?.split(",")
    .map((item) => normalizeLocale(item.split(";")[0]))
    .find((locale): locale is Locale => Boolean(locale));
  return accepted ?? "zh";
}
