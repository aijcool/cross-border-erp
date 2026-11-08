"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Eye } from "lucide-react";
import { api, errorText, numberValue, today, useApi } from "@/components/api";
import { useSession } from "@/components/app-shell";
import { DocumentLinesEditor, emptyDocumentLine, type DocumentLineInput } from "@/components/document-lines";
import { actionRoles, can } from "@/components/rbac";
import { SearchSelect } from "@/components/search-select";
import type { Customer, Product, SalesOrder } from "@/components/types";
import { Button, CreateButton, DataTable, DetailGrid, Field, FormGrid, Modal, PageHeader, Panel, ProgressBar, SearchInput, StatusBadge, Toolbar, useToast } from "@/components/ui";
import { useI18n } from "@/i18n/context";

export default function SalesOrdersPage() {
  const { t, formatDate, formatMoney, formatNumber, locale } = useI18n();
  const user = useSession();
  const { show } = useToast();
  const orders = useApi<SalesOrder[]>("/api/sales-orders");
  const customers = useApi<Customer[]>("/api/customers");
  const products = useApi<Product[]>("/api/products");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<SalesOrder | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [orderDate, setOrderDate] = useState(today());
  const [lines, setLines] = useState<DocumentLineInput[]>([emptyDocumentLine()]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const filtered = useMemo(() => orders.data?.filter((row) => `${row.number} ${row.customer.name}`.toLowerCase().includes(search.toLowerCase())) ?? null, [orders.data, search]);
  const editable = can(user.role, actionRoles.orders);
  const total = lines.reduce((sum, line) => sum + numberValue(line.quantity) * numberValue(line.unitPrice), 0);

  const openCreate = () => { setCustomerId(""); setOrderDate(today()); setLines([emptyDocumentLine()]); setFormError(""); setOpen(true); };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!customerId || !orderDate || lines.some((line) => !line.skuId || numberValue(line.quantity) <= 0 || numberValue(line.unitPrice) <= 0)) { setFormError(t("validationRequired")); return; }
    if (new Set(lines.map((line) => line.skuId)).size !== lines.length) { setFormError(t("validationDuplicateSku")); return; }
    setSaving(true); setFormError("");
    try {
      await api("/api/sales-orders", { method: "POST", body: { customerId, orderDate, lines: lines.map((line) => ({ skuId: line.skuId, quantity: line.quantity, unitPriceNgn: line.unitPrice })) } });
      show(t("salesOrderCreated")); setOpen(false); orders.reload();
    } catch (reason) { setFormError(errorText(reason)); }
    finally { setSaving(false); }
  };

  return <>
    <PageHeader title={t("salesOrdersTitle")} subtitle={t("salesOrdersSubtitle")} actions={editable && <CreateButton onClick={openCreate}>{t("newSalesOrder")}</CreateButton>} />
    <Panel>
      <Toolbar><SearchInput value={search} onChange={setSearch} placeholder={`${t("orderNumber")} / ${t("customerName")}`} /><span className="toolbar-spacer" /><span className="tag">{filtered?.length ?? 0} {t("navSalesOrders")}</span></Toolbar>
      <DataTable data={filtered} loading={orders.loading} error={orders.error} onRetry={orders.reload} rowKey={(row) => row.id} onRowClick={setSelected} emptyTitle={search ? t("noSearchResults") : t("noData")} columns={[
        { key: "number", header: t("orderNumber"), render: (row) => <><span className="cell-title mono">{row.number}</span><span className="cell-subtitle">{formatDate(row.orderDate)}</span></> },
        { key: "customer", header: t("customer"), render: (row) => <><strong>{row.customer.name}</strong><span className="cell-subtitle">{row.customer.country}</span></> },
        { key: "amount", header: t("orderTotalNgn"), className: "numeric", render: (row) => <><strong>{formatMoney(row.totalAmountNgn, "NGN")}</strong><span className="cell-subtitle">{formatMoney(row.revenueCny)}</span></> },
        { key: "rate", header: t("lockedRate"), className: "numeric", render: (row) => formatNumber(row.orderRateNgnToCny, 6) },
        { key: "profit", header: t("estimatedProfit"), className: "numeric", render: (row) => <strong className={numberValue(row.estimatedProfitCny) >= 0 ? "positive" : "negative"}>{formatMoney(row.estimatedProfitCny)}</strong> },
        { key: "collection", header: t("collectionProgress"), render: (row) => <ProgressBar value={numberValue(row.allocatedAmountNgn) / Math.max(1, numberValue(row.totalAmountNgn)) * 100} label={formatMoney(row.allocatedAmountNgn, "NGN")} /> },
        { key: "shipment", header: t("shipmentProgress"), render: (row) => { const quantity = row.lines.reduce((sum, line) => sum + numberValue(line.quantity), 0); const shipped = row.lines.reduce((sum, line) => sum + numberValue(line.shippedQuantity), 0); return <ProgressBar value={shipped / Math.max(1, quantity) * 100} label={`${formatNumber(shipped)} / ${formatNumber(quantity)}`} tone="indigo" />; } },
        { key: "status", header: t("status"), render: (row) => <StatusBadge status={row.status} /> },
        { key: "action", header: t("actions"), className: "cell-actions", render: (row) => <Button variant="ghost" size="sm" onClick={() => setSelected(row)}><Eye size={14} />{t("viewDetails")}</Button> },
      ]} />
    </Panel>
    <Modal open={open} onClose={() => setOpen(false)} title={t("newSalesOrder")} subtitle={t("salesOrdersSubtitle")} size="xl" footer={<><span className="footer-summary">{t("orderTotalNgn")} <strong>{formatMoney(total, "NGN")}</strong></span><Button variant="secondary" onClick={() => setOpen(false)}>{t("cancel")}</Button><Button loading={saving} onClick={submit}>{t("submit")}</Button></>}>
      <form onSubmit={submit} className="form-stack"><FormGrid>
        <Field label={t("customer")} required><SearchSelect value={customerId} onChange={setCustomerId} options={(customers.data ?? []).filter((row) => row.active).map((row) => ({ id: row.id, label: row.name, description: `${row.contact} · ${row.country}` }))} placeholder={t("selectCustomer")} disabled={!customers.data} /></Field>
        <Field label={t("orderDate")} required hint={t("rateHelp")}><input className="input" type="date" value={orderDate} onChange={(e) => setOrderDate(e.target.value)} /></Field>
      </FormGrid>{(customers.error || products.error) && <div className="form-error">{customers.error?.message ?? products.error?.message}</div>}<DocumentLinesEditor products={products.data ?? []} lines={lines} onChange={setLines} mode="sales" />{formError && <div className="form-error">{formError}</div>}</form>
    </Modal>
    <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.number ?? ""} subtitle={selected?.customer.name} size="xl">
      {selected && <><DetailGrid items={[
        { label: t("orderDate"), value: formatDate(selected.orderDate) }, { label: t("status"), value: <StatusBadge status={selected.status} /> }, { label: t("lockedRate"), value: `1 NGN = ${formatNumber(selected.orderRateNgnToCny, 10)} CNY` },
        { label: t("orderTotalNgn"), value: <strong>{formatMoney(selected.totalAmountNgn, "NGN")}</strong> }, { label: t("estimatedRevenue"), value: formatMoney(selected.revenueCny) }, { label: t("estimatedProfit"), value: <strong className="positive">{formatMoney(selected.estimatedProfitCny)}</strong> },
        { label: t("collected"), value: `${formatMoney(selected.allocatedAmountNgn, "NGN")} / ${formatMoney(selected.totalAmountNgn, "NGN")}` }, { label: t("estimatedCost"), value: formatMoney(selected.estimatedCostCny) }, { label: t("customer"), value: selected.customer.name },
      ]} /><h3 className="detail-section-title">{t("orderLines")}</h3><DataTable data={selected.lines} rowKey={(row) => row.id} columns={[
        { key: "sku", header: t("skuCode"), render: (row) => <><span className="cell-title mono">{row.sku.code}</span><span className="cell-subtitle">{row.sku.name}</span></> },
        { key: "qty", header: t("quantity"), className: "numeric", render: (row) => `${formatNumber(row.quantity)} ${row.sku.unit}` },
        { key: "shipped", header: t("shippedQuantity"), className: "numeric", render: (row) => formatNumber(row.shippedQuantity) },
        { key: "price", header: t("unitPriceNgn"), className: "numeric", render: (row) => formatMoney(row.unitPriceNgn, "NGN") },
        { key: "revenue", header: t("estimatedRevenue"), className: "numeric", render: (row) => formatMoney(row.revenueCny) },
        { key: "cost", header: t("estimatedCost"), className: "numeric", render: (row) => formatMoney(row.estimatedCostCny) },
        { key: "profit", header: t("estimatedProfit"), className: "numeric", render: (row) => <strong className={numberValue(row.estimatedProfitCny) >= 0 ? "positive" : "negative"}>{formatMoney(row.estimatedProfitCny)}</strong> },
      ]} /><div className="document-total"><span>{t("estimatedProfit")}</span><strong>{formatMoney(selected.estimatedProfitCny)}</strong></div></>}
    </Modal>
  </>;
}
