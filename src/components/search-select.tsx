"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { useI18n } from "@/i18n/context";

export interface SelectOption {
  id: string;
  label: string;
  description?: string;
}

export function SearchSelect({ value, options, onChange, placeholder, disabled }: { value: string; options: SelectOption[]; onChange: (id: string) => void; placeholder: string; disabled?: boolean }) {
  const { t } = useI18n();
  const selected = options.find((option) => option.id === value);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const filtered = options.filter((option) => `${option.label} ${option.description ?? ""}`.toLowerCase().includes(query.toLowerCase()));

  useEffect(() => {
    const close = (event: MouseEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return <div className={`search-select ${open ? "is-open" : ""}`} ref={root}>
    <button type="button" className="search-select-trigger" disabled={disabled} onClick={() => setOpen((current) => !current)} aria-expanded={open}>
      <span className={selected ? "" : "placeholder"}>{selected?.label ?? placeholder}</span><ChevronDown size={16} />
    </button>
    {open && <div className="search-select-menu">
      <div className="select-search"><Search size={15} /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("searchPlaceholder")} />{query && <button type="button" onClick={() => setQuery("")} aria-label={t("reset")}><X size={14} /></button>}</div>
      <div className="select-options">
        {filtered.length ? filtered.map((option) => <button type="button" key={option.id} className={option.id === value ? "selected" : ""} onClick={() => { onChange(option.id); setOpen(false); setQuery(""); }}>
          <span><strong>{option.label}</strong>{option.description && <small>{option.description}</small>}</span>{option.id === value && <Check size={16} />}
        </button>) : <div className="select-empty">{t("noSearchResults")}</div>}
      </div>
    </div>}
  </div>;
}
