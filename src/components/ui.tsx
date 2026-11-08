"use client";

import { createContext, useCallback, useContext, useEffect, useId, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { AlertCircle, Check, CheckCircle2, ChevronRight, Inbox, Info, LoaderCircle, Plus, Search, X, XCircle } from "lucide-react";
import { useI18n } from "@/i18n/context";
import type { MessageKey } from "@/i18n/zh";
import type { Status } from "./types";

export function Button({ variant = "primary", size = "md", loading, children, className = "", disabled, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger"; size?: "sm" | "md"; loading?: boolean }) {
  return <button className={`button button-${variant} button-${size} ${className}`} disabled={disabled || loading} {...props}>
    {loading && <LoaderCircle size={15} className="spin" />}{children}
  </button>;
}

export function IconButton({ label, children, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }) {
  return <button className={`icon-button ${className}`} aria-label={label} title={label} {...props}>{children}</button>;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return <div className="page-header">
    <div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
    {actions && <div className="page-actions">{actions}</div>}
  </div>;
}

export function Panel({ title, subtitle, action, children, className = "" }: { title?: string; subtitle?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`panel ${className}`}>
    {(title || action) && <div className="panel-header"><div>{title && <h2>{title}</h2>}{subtitle && <p>{subtitle}</p>}</div>{action}</div>}
    {children}
  </section>;
}

export function Field({ label, required, hint, error, children, className = "" }: { label: string; required?: boolean; hint?: string; error?: string; children: ReactNode; className?: string }) {
  return <label className={`field ${className}`}>
    <span className="field-label">{label}{required && <span className="required">*</span>}</span>
    {children}
    {error ? <span className="field-error"><AlertCircle size={13} />{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
  </label>;
}

export function FormGrid({ children, columns = 2 }: { children: ReactNode; columns?: 2 | 3 }) {
  return <div className={`form-grid form-grid-${columns}`}>{children}</div>;
}

export function Modal({ open, onClose, title, subtitle, children, footer, size = "md" }: { open: boolean; onClose: () => void; title: string; subtitle?: string; children: ReactNode; footer?: ReactNode; size?: "sm" | "md" | "lg" | "xl" }) {
  const titleId = useId();
  const { t } = useI18n();
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown", onKey); };
  }, [open, onClose]);
  if (!open) return null;
  return <div className="modal-layer" role="presentation">
    <div className="modal-backdrop" onMouseDown={onClose} />
    <div className={`modal modal-${size}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div className="modal-header"><div><h2 id={titleId}>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><IconButton label={t("close")} onClick={onClose}><X size={19} /></IconButton></div>
      <div className="modal-body">{children}</div>
      {footer && <div className="modal-footer">{footer}</div>}
    </div>
  </div>;
}

export interface Column<T> {
  key: string;
  header: ReactNode;
  render: (row: T) => ReactNode;
  className?: string;
}

export function DataTable<T>({ data, columns, rowKey, loading, error, onRetry, emptyTitle, emptyDescription, onRowClick, selectedRowKey }: {
  data: T[] | null;
  columns: Column<T>[];
  rowKey: (row: T) => string;
  loading?: boolean;
  error?: Error | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  onRowClick?: (row: T) => void;
  selectedRowKey?: string;
}) {
  const { t } = useI18n();
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  return <div className="table-scroll"><table className="data-table">
    <thead><tr>{columns.map((column) => <th key={column.key} className={column.className}>{column.header}</th>)}</tr></thead>
    <tbody>
      {loading ? Array.from({ length: 6 }, (_, index) => <tr key={index} className="skeleton-row">{columns.map((column) => <td key={column.key}><span className="skeleton" /></td>)}</tr>) :
        data && data.length > 0 ? data.map((row) => {
          const key = rowKey(row);
          return <tr key={key} onClick={onRowClick ? () => onRowClick(row) : undefined} className={`${onRowClick ? "clickable-row" : ""} ${selectedRowKey === key ? "selected-row" : ""}`}>
            {columns.map((column) => <td key={column.key} className={column.className}>{column.render(row)}</td>)}
          </tr>;
        }) : <tr><td colSpan={columns.length}><EmptyState title={emptyTitle} description={emptyDescription} /></td></tr>}
    </tbody>
  </table></div>;
}

export function EmptyState({ title, description, action }: { title?: string; description?: string; action?: ReactNode }) {
  const { t } = useI18n();
  return <div className="empty-state"><span className="empty-icon"><Inbox size={24} /></span><h3>{title ?? t("noData")}</h3><p>{description ?? t("noDataDescription")}</p>{action}</div>;
}

export function ErrorState({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  const { t } = useI18n();
  const forbidden = "status" in error && error.status === 403;
  return <div className="error-state"><span className="error-icon">{forbidden ? <XCircle size={23} /> : <AlertCircle size={23} />}</span><h3>{forbidden ? t("forbiddenTitle") : t("loadError")}</h3><p>{forbidden ? t("forbiddenDescription") : error.message}</p>{onRetry && !forbidden && <Button variant="secondary" size="sm" onClick={onRetry}>{t("retry")}</Button>}</div>;
}

export function LoadingBlock() {
  const { t } = useI18n();
  return <div className="loading-block" role="status"><LoaderCircle className="spin" size={24} /><span>{t("loading")}</span></div>;
}

export function StatusBadge({ status }: { status: Status }) {
  const { t } = useI18n();
  const tone = ["ACTIVE", "APPROVED", "SHIPPED", "FULLY_ALLOCATED", "AUTO_APPROVED"].includes(status) ? "success" : ["SUSPENDED"].includes(status) ? "danger" : "warning";
  return <span className={`badge badge-${tone}`}><span className="badge-dot" />{t(`status_${status}` as MessageKey)}</span>;
}

export function ActiveBadge({ active }: { active: boolean }) {
  const { t } = useI18n();
  return <span className={`badge badge-${active ? "success" : "neutral"}`}><span className="badge-dot" />{active ? t("enabled") : t("disabled")}</span>;
}

export function StatCard({ label, value, hint, icon, tone = "teal" }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; tone?: "teal" | "indigo" | "amber" | "rose" }) {
  return <div className={`stat-card stat-${tone}`}><div className="stat-top"><span>{label}</span>{icon && <span className="stat-icon">{icon}</span>}</div><strong className="stat-value">{value}</strong>{hint && <div className="stat-hint">{hint}</div>}</div>;
}

export function ProgressBar({ value, label, tone = "teal" }: { value: number; label?: string; tone?: "teal" | "indigo" }) {
  const normalized = Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));
  return <div className="progress-wrap">{label && <div className="progress-label"><span>{label}</span><strong>{normalized.toFixed(0)}%</strong></div>}<div className="progress-track"><span className={`progress-fill progress-${tone}`} style={{ width: `${normalized}%` }} /></div></div>;
}

export function SearchInput({ value, onChange, placeholder, onSubmit }: { value: string; onChange: (value: string) => void; placeholder: string; onSubmit?: () => void }) {
  const { t } = useI18n();
  return <form className="search-input" onSubmit={(event) => { event.preventDefault(); onSubmit?.(); }}><Search size={17} /><input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} aria-label={t("search")} />{value && <button type="button" aria-label={t("reset")} onClick={() => { onChange(""); onSubmit?.(); }}><X size={15} /></button>}</form>;
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="toolbar">{children}</div>;
}

export function CreateButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return <Button onClick={onClick}><Plus size={16} />{children}</Button>;
}

export function DetailGrid({ items }: { items: Array<{ label: string; value: ReactNode; wide?: boolean }> }) {
  return <dl className="detail-grid">{items.map((item) => <div key={item.label} className={item.wide ? "detail-wide" : ""}><dt>{item.label}</dt><dd>{item.value ?? "—"}</dd></div>)}</dl>;
}

export function InlineLink({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  return <button type="button" className="inline-link" onClick={onClick}>{children}<ChevronRight size={14} /></button>;
}

type ToastTone = "success" | "error" | "info";
interface ToastItem { id: number; message: string; tone: ToastTone }
const ToastContext = createContext<{ show: (message: string, tone?: ToastTone) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [items, setItems] = useState<ToastItem[]>([]);
  const show = useCallback((message: string, tone: ToastTone = "success") => {
    const id = Date.now() + Math.random();
    setItems((current) => [...current, { id, message, tone }]);
    window.setTimeout(() => setItems((current) => current.filter((item) => item.id !== id)), 4200);
  }, []);
  return <ToastContext.Provider value={{ show }}>{children}<div className="toast-stack" aria-live="polite">{items.map((item) => <div className={`toast toast-${item.tone}`} key={item.id}>
    {item.tone === "success" ? <CheckCircle2 size={18} /> : item.tone === "error" ? <AlertCircle size={18} /> : <Info size={18} />}
    <span>{item.message}</span><button aria-label={t("close")} onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))}><X size={15} /></button>
  </div>)}</div></ToastContext.Provider>;
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider");
  return context;
}

export function CheckMark() {
  return <Check size={14} aria-hidden="true" />;
}
