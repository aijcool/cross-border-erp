"use client";

import { useCallback, useEffect, useState } from "react";

export class ApiRequestError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
    this.name = "ApiRequestError";
  }
}

interface ApiOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const locale = document.documentElement.lang === "en" ? "en" : "zh";
  const separator = path.includes("?") ? "&" : "?";
  let response: Response;
  try {
    response = await fetch(`${path}${separator}locale=${locale}`, {
      ...options,
      headers: {
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        "Accept-Language": locale,
        ...options.headers,
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiRequestError(0, "NETWORK_ERROR", locale === "zh" ? "网络连接失败，请稍后重试" : "Network connection failed. Please try again.");
  }

  const payload = await response.json().catch(() => null) as { data?: T; error?: { code?: string; message?: string } } | null;
  if (!response.ok || payload?.error) {
    const error = new ApiRequestError(
      response.status,
      payload?.error?.code ?? "INTERNAL_ERROR",
      payload?.error?.message ?? (locale === "zh" ? "请求失败" : "Request failed"),
    );
    if (response.status === 401 && !window.location.pathname.endsWith("/login")) {
      const current = `${window.location.pathname}${window.location.search}`;
      window.location.assign(`/${locale}/login?next=${encodeURIComponent(current)}`);
    }
    throw error;
  }
  return payload?.data as T;
}

export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiRequestError | null>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const [version, setVersion] = useState(0);

  const reload = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => {
    if (!path) {
      setLoading(false);
      setData(null);
      setError(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    api<T>(path)
      .then((result) => { if (active) setData(result); })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof ApiRequestError ? reason : new ApiRequestError(0, "UNKNOWN", String(reason)));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [path, version]);

  return { data, error, loading, reload, setData };
}

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export function today() {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

export function numberValue(value: string | number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}
