"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Pencil, Power } from "lucide-react";
import { api, errorText, numberValue, useApi } from "@/components/api";
import { useSession } from "@/components/app-shell";
import { actionRoles, can } from "@/components/rbac";
import type { Warehouse } from "@/components/types";
import { ActiveBadge, Button, CreateButton, DataTable, Field, FormGrid, Modal, PageHeader, Panel, SearchInput, Toolbar, useToast } from "@/components/ui";
import { useI18n } from "@/i18n/context";

const blank = { code: "", name: "", address: "", country: "Nigeria", active: true };
const maxFieldLength = 300;

export default function WarehousesPage() {
  const { t, formatMoney, formatNumber } = useI18n();
  const user = useSession();
  const { show } = useToast();
  const warehouses = useApi<Warehouse[]>("/api/warehouses");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Warehouse | null>(null);
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const editable = can(user.role, actionRoles.warehouses);
  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return warehouses.data?.filter((row) => `${row.code} ${row.name} ${row.address} ${row.country}`.toLowerCase().includes(keyword)) ?? null;
  }, [warehouses.data, search]);

  const openCreate = () => {
    setEditing(null);
    setForm(blank);
    setFormError("");
    setOpen(true);
  };
  const openEdit = (warehouse: Warehouse) => {
    setEditing(warehouse);
    setForm({ code: warehouse.code, name: warehouse.name, address: warehouse.address, country: warehouse.country, active: warehouse.active });
    setFormError("");
    setOpen(true);
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    const values = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, typeof value === "string" ? value.trim() : value])) as typeof blank;
    if (![values.code, values.name, values.address, values.country].every(Boolean)) {
      setFormError(t("validationRequired"));
      return;
    }
    if ([values.code, values.name, values.address, values.country].some((value) => value.length > maxFieldLength)) {
      setFormError(t("validationMaxLength", { max: maxFieldLength }));
      return;
    }
    if (warehouses.data?.some((row) => row.id !== editing?.id && row.code === values.code)) {
      setFormError(t("validationWarehouseCodeUnique"));
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      await api(editing ? `/api/warehouses/${editing.id}` : "/api/warehouses", { method: editing ? "PATCH" : "POST", body: values });
      show(editing ? t("warehouseUpdated") : t("warehouseCreated"));
      setOpen(false);
      warehouses.reload();
    } catch (reason) {
      setFormError(errorText(reason));
    } finally {
      setSaving(false);
    }
  };
  const toggle = async (warehouse: Warehouse) => {
    try {
      await api(`/api/warehouses/${warehouse.id}`, { method: "PATCH", body: { active: !warehouse.active } });
      show(t("warehouseUpdated"));
      warehouses.reload();
    } catch (reason) {
      show(errorText(reason), "error");
    }
  };

  return <>
    <PageHeader title={t("warehousesTitle")} subtitle={t("warehousesSubtitle")} actions={editable && <CreateButton onClick={openCreate}>{t("newWarehouse")}</CreateButton>} />
    <Panel>
      <Toolbar><SearchInput value={search} onChange={setSearch} placeholder={t("searchWarehouses")} /><span className="toolbar-spacer" /><span className="tag">{filtered?.length ?? 0} {t("navWarehouses")}</span></Toolbar>
      <DataTable data={filtered} loading={warehouses.loading} error={warehouses.error} onRetry={warehouses.reload} rowKey={(row) => row.id} emptyTitle={search ? t("noSearchResults") : t("noWarehouses")} emptyDescription={search ? t("noSearchDescription") : t("noWarehousesDescription")} columns={[
        { key: "code", header: t("warehouseCode"), render: (row) => <strong className="mono">{row.code}</strong> },
        { key: "name", header: t("warehouseName"), render: (row) => <span className="cell-title">{row.name}</span> },
        { key: "address", header: t("detailedAddress"), render: (row) => <div className="truncate" title={row.address}>{row.address}</div> },
        { key: "country", header: t("country"), render: (row) => row.country },
        { key: "skus", header: t("skuCount"), className: "numeric", render: (row) => formatNumber(row.warehouseStocks?.length ?? 0, 0) },
        { key: "stock", header: t("totalUnits"), className: "numeric", render: (row) => <strong>{formatNumber((row.warehouseStocks ?? []).reduce((sum, stock) => sum + numberValue(stock.stockQuantity), 0))}</strong> },
        { key: "value", header: t("inventoryValue"), className: "numeric", render: (row) => <strong>{formatMoney((row.warehouseStocks ?? []).reduce((sum, stock) => sum + numberValue(stock.stockQuantity) * numberValue(stock.movingAverageCostCny), 0))}</strong> },
        { key: "status", header: t("status"), render: (row) => <ActiveBadge active={row.active} /> },
        ...(editable ? [{ key: "actions", header: t("actions"), className: "cell-actions", render: (row: Warehouse) => <><Button variant="ghost" size="sm" onClick={() => openEdit(row)}><Pencil size={14} />{t("edit")}</Button><Button variant="ghost" size="sm" onClick={() => toggle(row)}><Power size={14} />{row.active ? t("disable") : t("enable")}</Button></> }] : []),
      ]} />
    </Panel>
    <Modal open={open} onClose={() => setOpen(false)} title={editing ? t("editWarehouse") : t("newWarehouse")} subtitle={t("warehousesSubtitle")} size="lg" footer={<><Button variant="secondary" onClick={() => setOpen(false)}>{t("cancel")}</Button><Button loading={saving} onClick={save}>{t("save")}</Button></>}>
      <form className="form-stack" onSubmit={save}>
        <FormGrid>
          <Field label={t("warehouseCode")} required><input className="input mono" maxLength={maxFieldLength} value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} /></Field>
          <Field label={t("warehouseName")} required><input className="input" maxLength={maxFieldLength} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field>
          <Field label={t("country")} required className="field-span-2"><input className="input" maxLength={maxFieldLength} value={form.country} onChange={(event) => setForm({ ...form, country: event.target.value })} /></Field>
          <Field label={t("detailedAddress")} required className="field-span-2"><textarea className="input" maxLength={maxFieldLength} value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} /></Field>
        </FormGrid>
        <label className="checkbox-row"><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} /><span>{t("active")}<small>{t("noWarehousesDescription")}</small></span></label>
        {formError && <div className="form-error">{formError}</div>}
      </form>
    </Modal>
  </>;
}
