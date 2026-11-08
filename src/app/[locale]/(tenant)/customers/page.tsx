"use client";

import { useDeferredValue, useState, type FormEvent } from "react";
import { Pencil, Power } from "lucide-react";
import { api, errorText, useApi } from "@/components/api";
import { useSession } from "@/components/app-shell";
import { actionRoles, can } from "@/components/rbac";
import type { Customer } from "@/components/types";
import { ActiveBadge, Button, CreateButton, DataTable, Field, FormGrid, Modal, PageHeader, Panel, SearchInput, Toolbar, useToast } from "@/components/ui";
import { useI18n } from "@/i18n/context";

const blank = { name: "", contact: "", phone: "", address: "", country: "", creditLimit: "0", creditDays: "0", active: true };

export default function CustomersPage() {
  const { t, formatMoney } = useI18n();
  const user = useSession();
  const { show } = useToast();
  const [search, setSearch] = useState("");
  const deferred = useDeferredValue(search);
  const { data, loading, error, reload } = useApi<Customer[]>(`/api/customers?search=${encodeURIComponent(deferred)}`);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const editable = can(user.role, actionRoles.customers);

  const create = () => { setEditing(null); setForm(blank); setFormError(""); setOpen(true); };
  const edit = (row: Customer) => {
    setEditing(row); setForm({ name: row.name, contact: row.contact, phone: row.phone, address: row.address, country: row.country, creditLimit: row.creditLimit, creditDays: String(row.creditDays), active: row.active }); setFormError(""); setOpen(true);
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (![form.name, form.contact, form.phone, form.address, form.country].every((value) => value.trim())) { setFormError(t("validationRequired")); return; }
    if (Number(form.creditLimit) < 0 || !Number.isFinite(Number(form.creditLimit)) || !Number.isInteger(Number(form.creditDays)) || Number(form.creditDays) < 0) { setFormError(t("validationNonNegative")); return; }
    setSaving(true); setFormError("");
    try {
      await api(editing ? `/api/customers/${editing.id}` : "/api/customers", { method: editing ? "PATCH" : "POST", body: { ...form, creditLimit: form.creditLimit, creditDays: Number(form.creditDays) } });
      show(editing ? t("customerUpdated") : t("customerCreated")); setOpen(false); reload();
    } catch (reason) { setFormError(errorText(reason)); }
    finally { setSaving(false); }
  };
  const toggle = async (row: Customer) => {
    try { await api(`/api/customers/${row.id}`, { method: "PATCH", body: { active: !row.active } }); show(t("customerUpdated")); reload(); }
    catch (reason) { show(errorText(reason), "error"); }
  };

  return <>
    <PageHeader title={t("customersTitle")} subtitle={t("customersSubtitle")} actions={editable && <CreateButton onClick={create}>{t("newCustomer")}</CreateButton>} />
    <Panel>
      <Toolbar><SearchInput value={search} onChange={setSearch} placeholder={t("searchCustomers")} /><span className="toolbar-spacer" /><span className="tag">{data?.length ?? 0} {t("navCustomers")}</span></Toolbar>
      <DataTable data={data} loading={loading} error={error} onRetry={reload} rowKey={(row) => row.id} emptyTitle={search ? t("noSearchResults") : t("noData")} columns={[
        { key: "name", header: t("customerName"), render: (row) => <><span className="cell-title">{row.name}</span><span className="cell-subtitle">{row.country}</span></> },
        { key: "contact", header: t("contact"), render: (row) => <><strong>{row.contact}</strong><span className="cell-subtitle">{row.phone}</span></> },
        { key: "address", header: t("address"), render: (row) => <div className="truncate" title={row.address}>{row.address}</div> },
        { key: "credit", header: t("creditLimit"), className: "numeric", render: (row) => formatMoney(row.creditLimit, "NGN") },
        { key: "days", header: t("creditDays"), className: "numeric", render: (row) => row.creditDays },
        { key: "status", header: t("status"), render: (row) => <ActiveBadge active={row.active} /> },
        ...(editable ? [{ key: "actions", header: t("actions"), className: "cell-actions", render: (row: Customer) => <><Button variant="ghost" size="sm" onClick={() => edit(row)}><Pencil size={14} />{t("edit")}</Button><Button variant="ghost" size="sm" onClick={() => toggle(row)}><Power size={14} />{row.active ? t("disable") : t("enable")}</Button></> }] : []),
      ]} />
    </Panel>
    <Modal open={open} onClose={() => setOpen(false)} title={editing ? t("editCustomer") : t("newCustomer")} size="lg" footer={<><Button variant="secondary" onClick={() => setOpen(false)}>{t("cancel")}</Button><Button loading={saving} onClick={save}>{saving ? t("saving") : t("save")}</Button></>}>
      <form className="form-stack" onSubmit={save}>
        <FormGrid>
          <Field label={t("customerName")} required><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label={t("country")} required><input className="input" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></Field>
          <Field label={t("contact")} required><input className="input" value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} /></Field>
          <Field label={t("phone")} required><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
          <Field label={t("address")} required className="field-span-2"><textarea className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
          <Field label={t("creditLimit")} required><div className="input-with-prefix"><input className="input numeric" type="number" min="0" step="0.01" value={form.creditLimit} onChange={(e) => setForm({ ...form, creditLimit: e.target.value })} /></div></Field>
          <Field label={t("creditDays")} required><input className="input numeric" type="number" min="0" max="3650" step="1" value={form.creditDays} onChange={(e) => setForm({ ...form, creditDays: e.target.value })} /></Field>
        </FormGrid>
        <label className="checkbox-row"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />{t("active")}</label>
        {formError && <div className="form-error">{formError}</div>}
      </form>
    </Modal>
  </>;
}
