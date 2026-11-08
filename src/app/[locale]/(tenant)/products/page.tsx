"use client";

import { useDeferredValue, useState, type FormEvent } from "react";
import { Pencil, Plus, Power } from "lucide-react";
import { api, errorText, useApi } from "@/components/api";
import { useSession } from "@/components/app-shell";
import { can, actionRoles } from "@/components/rbac";
import type { Product } from "@/components/types";
import { ActiveBadge, Button, CreateButton, DataTable, Field, FormGrid, Modal, PageHeader, Panel, SearchInput, Toolbar, useToast } from "@/components/ui";
import { useI18n } from "@/i18n/context";

const blank = { code: "", name: "", spec: "", packaging: "", color: "", unit: "", active: true };

export default function ProductsPage() {
  const { t, formatNumber, formatMoney } = useI18n();
  const user = useSession();
  const { show } = useToast();
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const { data, loading, error, reload } = useApi<Product[]>(`/api/products?search=${encodeURIComponent(deferredSearch)}`);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const editable = can(user.role, actionRoles.products);

  const openCreate = () => { setEditing(null); setForm(blank); setFormError(""); setOpen(true); };
  const openEdit = (product: Product) => {
    setEditing(product);
    setForm({ code: product.code, name: product.name, spec: product.spec, packaging: product.packaging, color: product.color, unit: product.unit, active: product.active });
    setFormError(""); setOpen(true);
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (Object.values(form).slice(0, 6).some((value) => !String(value).trim())) { setFormError(t("validationRequired")); return; }
    setSaving(true); setFormError("");
    try {
      await api(editing ? `/api/products/${editing.id}` : "/api/products", { method: editing ? "PATCH" : "POST", body: form });
      show(editing ? t("productUpdated") : t("productCreated")); setOpen(false); reload();
    } catch (reason) { setFormError(errorText(reason)); }
    finally { setSaving(false); }
  };
  const toggle = async (product: Product) => {
    try { await api(`/api/products/${product.id}`, { method: "PATCH", body: { active: !product.active } }); show(t("productUpdated")); reload(); }
    catch (reason) { show(errorText(reason), "error"); }
  };

  return <>
    <PageHeader title={t("productsTitle")} subtitle={t("productsSubtitle")} actions={editable && <CreateButton onClick={openCreate}>{t("newProduct")}</CreateButton>} />
    <Panel>
      <Toolbar><SearchInput value={search} onChange={setSearch} placeholder={t("searchProducts")} /><span className="toolbar-spacer" /><span className="tag">{data?.length ?? 0} SKU</span></Toolbar>
      <DataTable data={data} loading={loading} error={error} onRetry={reload} rowKey={(row) => row.id} emptyTitle={search ? t("noSearchResults") : t("noData")} emptyDescription={search ? t("noSearchDescription") : t("noDataDescription")} columns={[
        { key: "code", header: t("skuCode"), render: (row) => <><span className="cell-title mono">{row.code}</span><span className="cell-subtitle">{row.unit}</span></> },
        { key: "name", header: t("productName"), render: (row) => <><span className="cell-title">{row.name}</span><span className="cell-subtitle">{row.spec}</span></> },
        { key: "packaging", header: t("packaging"), render: (row) => row.packaging },
        { key: "color", header: t("color"), render: (row) => <span className="tag">{row.color}</span> },
        { key: "stock", header: t("stockQuantity"), className: "numeric", render: (row) => <strong>{formatNumber(row.stockQuantity)}</strong> },
        { key: "cost", header: t("movingAverageCost"), className: "numeric", render: (row) => formatMoney(row.movingAverageCostCny) },
        { key: "status", header: t("status"), render: (row) => <ActiveBadge active={row.active} /> },
        ...(editable ? [{ key: "actions", header: t("actions"), className: "cell-actions", render: (row: Product) => <><Button variant="ghost" size="sm" onClick={() => openEdit(row)}><Pencil size={14} />{t("edit")}</Button><Button variant="ghost" size="sm" onClick={() => toggle(row)}><Power size={14} />{row.active ? t("disable") : t("enable")}</Button></> }] : []),
      ]} />
    </Panel>
    <Modal open={open} onClose={() => setOpen(false)} title={editing ? t("editProduct") : t("newProduct")} size="lg" footer={<><Button variant="secondary" onClick={() => setOpen(false)}>{t("cancel")}</Button><Button loading={saving} onClick={save}>{saving ? t("saving") : t("save")}</Button></>}>
      <form className="form-stack" onSubmit={save}>
        <FormGrid columns={3}>
          <Field label={t("skuCode")} required><input className="input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></Field>
          <Field label={t("productName")} required className="field-span-2"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label={t("specification")} required><input className="input" value={form.spec} onChange={(e) => setForm({ ...form, spec: e.target.value })} /></Field>
          <Field label={t("packaging")} required><input className="input" value={form.packaging} onChange={(e) => setForm({ ...form, packaging: e.target.value })} /></Field>
          <Field label={t("color")} required><input className="input" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} /></Field>
          <Field label={t("unit")} required><input className="input" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="PCS" /></Field>
        </FormGrid>
        <label className="checkbox-row"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />{t("active")}</label>
        {formError && <div className="form-error">{formError}</div>}
      </form>
    </Modal>
  </>;
}
