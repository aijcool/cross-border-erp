"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Eye } from "lucide-react";
import { api, errorText, numberValue, today, useApi } from "@/components/api";
import { useSession } from "@/components/app-shell";
import { DocumentLinesEditor, emptyDocumentLine, type DocumentLineInput } from "@/components/document-lines";
import { actionRoles, can } from "@/components/rbac";
import type { Product, Purchase, Warehouse } from "@/components/types";
import { Button, CreateButton, DataTable, DetailGrid, Field, FormGrid, Modal, PageHeader, Panel, SearchInput, StatusBadge, Toolbar, useToast } from "@/components/ui";
import { useI18n } from "@/i18n/context";

export default function PurchasesPage() {
  const { t, formatDate, formatMoney, formatNumber } = useI18n();
  const user = useSession();
  const { show } = useToast();
  const purchases = useApi<Purchase[]>("/api/purchases");
  const products = useApi<Product[]>("/api/products");
  const warehouses = useApi<Warehouse[]>("/api/warehouses");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Purchase | null>(null);
  const [supplier, setSupplier] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [receiptDate, setReceiptDate] = useState(today());
  const [lines, setLines] = useState<DocumentLineInput[]>([emptyDocumentLine()]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const filtered = useMemo(() => purchases.data?.filter((row) => `${row.number} ${row.supplier} ${row.warehouse.name} ${row.warehouse.code}`.toLowerCase().includes(search.toLowerCase())) ?? null, [purchases.data, search]);
  const activeWarehouses = useMemo(() => (warehouses.data ?? []).filter((warehouse) => warehouse.active), [warehouses.data]);
  const editable = can(user.role, actionRoles.purchases);
  const total = lines.reduce((sum, line) => sum + numberValue(line.quantity) * numberValue(line.unitPrice), 0);

  useEffect(() => {
    if (open && !activeWarehouses.some((warehouse) => warehouse.id === warehouseId)) setWarehouseId(activeWarehouses[0]?.id ?? "");
  }, [open, activeWarehouses, warehouseId]);

  const openCreate = () => { setSupplier(""); setWarehouseId(activeWarehouses[0]?.id ?? ""); setReceiptDate(today()); setLines([emptyDocumentLine()]); setFormError(""); setOpen(true); };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!warehouseId || !activeWarehouses.some((warehouse) => warehouse.id === warehouseId)) { setFormError(t("validationNoActiveWarehouse")); return; }
    if (!supplier.trim() || !receiptDate || lines.some((line) => !line.skuId || numberValue(line.quantity) <= 0 || numberValue(line.unitPrice) <= 0)) { setFormError(t("validationRequired")); return; }
    if (new Set(lines.map((line) => line.skuId)).size !== lines.length) { setFormError(t("validationDuplicateSku")); return; }
    setSaving(true); setFormError("");
    try {
      await api("/api/purchases", { method: "POST", body: { warehouseId, supplier: supplier.trim(), receiptDate, lines: lines.map((line) => ({ skuId: line.skuId, quantity: line.quantity, unitCostCny: line.unitPrice })) } });
      show(t("purchaseCreated")); setOpen(false); purchases.reload();
    } catch (reason) { setFormError(errorText(reason)); }
    finally { setSaving(false); }
  };

  return <>
    <PageHeader title={t("purchasesTitle")} subtitle={t("purchasesSubtitle")} actions={editable && <CreateButton onClick={openCreate}>{t("newPurchase")}</CreateButton>} />
    <Panel>
      <Toolbar><SearchInput value={search} onChange={setSearch} placeholder={`${t("purchaseNumber")} / ${t("supplier")}`} /><span className="toolbar-spacer" /><span className="tag">{filtered?.length ?? 0} {t("navPurchases")}</span></Toolbar>
      <DataTable data={filtered} loading={purchases.loading} error={purchases.error} onRetry={purchases.reload} rowKey={(row) => row.id} onRowClick={setSelected} emptyTitle={search ? t("noSearchResults") : t("noData")} columns={[
        { key: "number", header: t("purchaseNumber"), render: (row) => <span className="cell-title mono">{row.number}</span> },
        { key: "supplier", header: t("supplier"), render: (row) => <strong>{row.supplier}</strong> },
        { key: "date", header: t("receiptDate"), render: (row) => formatDate(row.receiptDate) },
        { key: "warehouse", header: t("receivingWarehouse"), render: (row) => <><strong>{row.warehouse.name}</strong><span className="cell-subtitle"><span className="mono">{row.warehouse.code}</span> · {row.warehouse.address}</span></> },
        { key: "lines", header: t("details"), className: "numeric", render: (row) => `${row.lines.length} SKU` },
        { key: "quantity", header: t("totalQuantity"), className: "numeric", render: (row) => formatNumber(row.totalQuantity) },
        { key: "total", header: t("purchaseTotalCny"), className: "numeric", render: (row) => <strong>{formatMoney(row.totalAmountCny)}</strong> },
        { key: "status", header: t("approvalStatus"), render: (row) => <StatusBadge status={row.status} /> },
        { key: "action", header: t("actions"), className: "cell-actions", render: (row) => <Button variant="ghost" size="sm" onClick={() => setSelected(row)}><Eye size={14} />{t("viewDetails")}</Button> },
      ]} />
    </Panel>
    <Modal open={open} onClose={() => setOpen(false)} title={t("newPurchase")} subtitle={t("purchasesSubtitle")} size="xl" footer={<><span className="footer-summary">{t("purchaseTotalCny")} <strong>{formatMoney(total)}</strong></span><Button variant="secondary" onClick={() => setOpen(false)}>{t("cancel")}</Button><Button loading={saving} disabled={!warehouseId || !activeWarehouses.length || warehouses.loading} onClick={submit}>{t("submit")}</Button></>}>
      <form onSubmit={submit} className="form-stack">
        <FormGrid><Field label={t("supplier")} required><input className="input" maxLength={300} value={supplier} onChange={(e) => setSupplier(e.target.value)} /></Field><Field label={t("receiptDate")} required><input className="input" type="date" value={receiptDate} onChange={(e) => setReceiptDate(e.target.value)} /></Field></FormGrid>
        <Field label={t("receivingWarehouse")} required><select className="input" value={warehouseId} disabled={!activeWarehouses.length} onChange={(event) => setWarehouseId(event.target.value)}><option value="">{t("selectWarehouse")}</option>{activeWarehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name} · {warehouse.code} · {warehouse.address}</option>)}</select></Field>
        {warehouses.error && <div className="form-error">{warehouses.error.message}</div>}
        {!warehouses.loading && !warehouses.error && !activeWarehouses.length && <div className="form-error">{t("noActiveWarehouses")}</div>}
        {products.error ? <div className="form-error">{products.error.message}</div> : <DocumentLinesEditor products={products.data ?? []} lines={lines} onChange={setLines} mode="purchase" />}
        {formError && <div className="form-error">{formError}</div>}
      </form>
    </Modal>
    <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.number ?? ""} subtitle={t("purchaseLines")} size="lg">
      {selected && <><DetailGrid items={[{ label: t("supplier"), value: selected.supplier }, { label: t("receiptDate"), value: formatDate(selected.receiptDate) }, { label: t("receivingWarehouse"), value: `${selected.warehouse.name} · ${selected.warehouse.code}` }, { label: t("detailedAddress"), value: selected.warehouse.address, wide: true }, { label: t("approvalStatus"), value: <StatusBadge status={selected.status} /> }, { label: t("totalQuantity"), value: formatNumber(selected.totalQuantity) }, { label: t("purchaseTotalCny"), value: <strong>{formatMoney(selected.totalAmountCny)}</strong> }]} />
      <DataTable data={selected.lines} rowKey={(row) => row.id} columns={[
        { key: "sku", header: t("skuCode"), render: (row) => <><span className="cell-title mono">{row.sku.code}</span><span className="cell-subtitle">{row.sku.name}</span></> },
        { key: "qty", header: t("quantity"), className: "numeric", render: (row) => `${formatNumber(row.quantity)} ${row.sku.unit}` },
        { key: "cost", header: t("unitCostCny"), className: "numeric", render: (row) => formatMoney(row.unitCostCny) },
        { key: "total", header: t("lineTotalCny"), className: "numeric", render: (row) => <strong>{formatMoney(row.lineTotalCny)}</strong> },
      ]} /></>}
    </Modal>
  </>;
}
