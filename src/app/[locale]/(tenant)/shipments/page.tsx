"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Eye, MapPin, ShieldAlert } from "lucide-react";
import { api, errorText, numberValue, useApi } from "@/components/api";
import { useSession } from "@/components/app-shell";
import { actionRoles, can } from "@/components/rbac";
import type { InventoryProduct, SalesOrder, Shipment, Warehouse } from "@/components/types";
import { Button, CreateButton, DataTable, DetailGrid, Field, FormGrid, Modal, PageHeader, Panel, SearchInput, StatusBadge, Toolbar, useToast } from "@/components/ui";
import { useI18n } from "@/i18n/context";

export default function ShipmentsPage() {
  const { t, formatDate, formatMoney, formatNumber } = useI18n();
  const user = useSession();
  const { show } = useToast();
  const shipments = useApi<Shipment[]>("/api/shipments");
  const orders = useApi<SalesOrder[]>("/api/sales-orders");
  const warehouses = useApi<Warehouse[]>("/api/warehouses");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [orderId, setOrderId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const inventory = useApi<InventoryProduct[]>(open ? "/api/inventory" : null);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [manualOverride, setManualOverride] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [selected, setSelected] = useState<Shipment | null>(null);
  const editable = can(user.role, actionRoles.shipments);
  const filtered = useMemo(() => shipments.data?.filter((row) => `${row.number} ${row.salesOrder.number} ${row.customerName} ${row.warehouse.name} ${row.warehouse.code}`.toLowerCase().includes(search.toLowerCase())) ?? null, [shipments.data, search]);
  const activeWarehouses = useMemo(() => (warehouses.data ?? []).filter((warehouse) => warehouse.active), [warehouses.data]);
  const shippableOrders = useMemo(() => (orders.data ?? []).filter((order) => order.lines.some((line) => numberValue(line.quantity) > numberValue(line.shippedQuantity))), [orders.data]);
  const order = orders.data?.find((row) => row.id === orderId) ?? null;
  const paidRatio = order ? Math.min(1, numberValue(order.allocatedAmountNgn) / Math.max(1, numberValue(order.totalAmountNgn))) : 0;

  useEffect(() => {
    if (!open || activeWarehouses.some((warehouse) => warehouse.id === warehouseId)) return;
    setWarehouseId(activeWarehouses[0]?.id ?? "");
    setQuantities({});
  }, [open, activeWarehouses, warehouseId]);

  const openCreate = () => { setOrderId(""); setWarehouseId(activeWarehouses[0]?.id ?? ""); setQuantities({}); setManualOverride(false); setOverrideReason(""); setFormError(""); setOpen(true); };
  const collectionAvailable = (line: SalesOrder["lines"][number]) => {
    const remaining = Math.max(0, numberValue(line.quantity) - numberValue(line.shippedQuantity));
    if (manualOverride) return remaining;
    return Math.max(0, Math.min(remaining, numberValue(line.quantity) * paidRatio - numberValue(line.shippedQuantity)));
  };
  const warehouseStock = (line: SalesOrder["lines"][number]) => {
    const product = inventory.data?.find((row) => row.id === line.skuId);
    return numberValue(product?.warehouseStocks.find((stock) => stock.warehouseId === warehouseId)?.stockQuantity ?? 0);
  };
  const available = (line: SalesOrder["lines"][number]) => {
    const reservedByOtherLines = order?.lines.filter((other) => other.id !== line.id && other.skuId === line.skuId).reduce((sum, other) => sum + Math.max(0, numberValue(quantities[other.id])), 0) ?? 0;
    return Math.max(0, Math.min(collectionAvailable(line), warehouseStock(line) - reservedByOtherLines));
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!warehouseId || !activeWarehouses.some((warehouse) => warehouse.id === warehouseId)) { setFormError(t("validationNoActiveWarehouse")); return; }
    if (!order) { setFormError(t("validationRequired")); return; }
    if (!inventory.data) { setFormError(t("validationRequired")); return; }
    const lines = order.lines.filter((line) => numberValue(quantities[line.id]) > 0).map((line) => ({ salesOrderLineId: line.id, quantity: quantities[line.id] }));
    if (!lines.length) { setFormError(t("validationShipment")); return; }
    if (lines.some((input) => { const line = order.lines.find((item) => item.id === input.salesOrderLineId)!; return numberValue(input.quantity) > available(line); })) { setFormError(t("validationShipmentStock")); return; }
    if (manualOverride && !overrideReason.trim()) { setFormError(t("validationOverrideReason")); return; }
    setSaving(true); setFormError("");
    try {
      await api("/api/shipments", { method: "POST", body: { warehouseId, salesOrderId: order.id, manualOverride, ...(manualOverride ? { overrideReason } : {}), lines } });
      show(t("shipmentCreated")); setOpen(false); shipments.reload(); orders.reload();
    } catch (reason) { setFormError(errorText(reason)); }
    finally { setSaving(false); }
  };

  return <>
    <PageHeader title={t("shipmentsTitle")} subtitle={t("shipmentsSubtitle")} actions={editable && <CreateButton onClick={openCreate}>{t("newShipment")}</CreateButton>} />
    <Panel>
      <Toolbar><SearchInput value={search} onChange={setSearch} placeholder={`${t("shipmentNumber")} / ${t("orderNumber")} / ${t("customer")}`} /><span className="toolbar-spacer" /><span className="tag">{filtered?.length ?? 0} {t("navShipments")}</span></Toolbar>
      <DataTable data={filtered} loading={shipments.loading} error={shipments.error} onRetry={shipments.reload} rowKey={(row) => row.id} onRowClick={setSelected} columns={[
        { key: "number", header: t("shipmentNumber"), render: (row) => <><span className="cell-title mono">{row.number}</span><span className="cell-subtitle">{formatDate(row.shipmentDate)}</span></> },
        { key: "order", header: t("orderNumber"), render: (row) => <strong className="mono">{row.salesOrder.number}</strong> },
        { key: "customer", header: t("customer"), render: (row) => <><strong>{row.customerName}</strong><span className="cell-subtitle">{row.customerCountry}</span></> },
        { key: "warehouse", header: t("shippingWarehouse"), render: (row) => <><strong>{row.warehouse.name}</strong><span className="cell-subtitle"><span className="mono">{row.warehouse.code}</span> · {row.warehouse.address}</span></> },
        { key: "amount", header: t("amount"), className: "numeric", render: (row) => formatMoney(row.totalAmountNgn, "NGN") },
        { key: "revenue", header: t("actualRevenue"), className: "numeric", render: (row) => formatMoney(row.actualRevenueCny) },
        { key: "cost", header: t("actualCost"), className: "numeric", render: (row) => formatMoney(row.actualCostCny) },
        { key: "profit", header: t("actualProfit"), className: "numeric", render: (row) => <strong className={numberValue(row.actualProfitCny) >= 0 ? "positive" : "negative"}>{formatMoney(row.actualProfitCny)}</strong> },
        { key: "status", header: t("status"), render: (row) => row.manualOverride ? <span className="badge badge-warning"><ShieldAlert size={12} />{t("manualOverride")}</span> : <StatusBadge status={row.status} /> },
        { key: "action", header: t("actions"), className: "cell-actions", render: (row) => <Button variant="ghost" size="sm" onClick={() => setSelected(row)}><Eye size={14} />{t("viewDetails")}</Button> },
      ]} />
    </Panel>
    <Modal open={open} onClose={() => setOpen(false)} title={t("newShipment")} subtitle={t("shipmentsSubtitle")} size="xl" footer={<><Button variant="secondary" onClick={() => setOpen(false)}>{t("cancel")}</Button><Button loading={saving} disabled={!warehouseId || !activeWarehouses.length || warehouses.loading || inventory.loading || !inventory.data} onClick={submit}>{t("submit")}</Button></>}>
      <form onSubmit={submit} className="form-stack">
        <FormGrid>
          <Field label={t("selectOrder")} required><select className="input" value={orderId} onChange={(e) => { setOrderId(e.target.value); setQuantities({}); }}><option value="">{t("selectOrder")}</option>{shippableOrders.map((row) => <option key={row.id} value={row.id}>{row.number} · {row.customer.name}</option>)}</select></Field>
          <Field label={t("shippingWarehouse")} required><select className="input" value={warehouseId} disabled={!activeWarehouses.length} onChange={(event) => { setWarehouseId(event.target.value); setQuantities({}); }}><option value="">{t("selectWarehouse")}</option>{activeWarehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name} · {warehouse.code} · {warehouse.address}</option>)}</select></Field>
        </FormGrid>
        {warehouses.error && <div className="form-error">{warehouses.error.message}</div>}
        {!warehouses.loading && !warehouses.error && !activeWarehouses.length && <div className="form-error">{t("noActiveWarehouses")}</div>}
        {inventory.error && <div className="form-error">{inventory.error.message}</div>}
        {!orders.loading && !shippableOrders.length && <div className="form-info">{t("noShippableOrders")}</div>}
        {order && <>
          <div className="allocation-summary"><div className="mini-stat"><span>{t("paidRatio")}</span><strong>{(paidRatio * 100).toFixed(1)}%</strong></div><div className="mini-stat"><span>{t("collected")}</span><strong>{formatMoney(order.allocatedAmountNgn, "NGN")}</strong></div><div className="mini-stat"><span>{t("orderBalance")}</span><strong>{formatMoney(numberValue(order.totalAmountNgn) - numberValue(order.allocatedAmountNgn), "NGN")}</strong></div></div>
          <div className="shipping-card"><h3><MapPin size={16} />{t("shippingAddress")}</h3><p><strong>{order.customer.name}</strong> · {order.customer.contact} · {order.customer.phone}<br />{order.customer.address}, {order.customer.country}</p></div>
          <div className="shipment-lines">{order.lines.filter((line) => numberValue(line.quantity) > numberValue(line.shippedQuantity)).map((line) => <div className="shipment-line" key={line.id}><div className="line-product"><strong className="mono">{line.sku.code}</strong><span>{line.sku.name}</span></div><div className="line-metric"><span>{t("orderedQuantity")} / {t("shippedQuantity")}</span><strong>{formatNumber(line.quantity)} / {formatNumber(line.shippedQuantity)} {line.sku.unit}</strong></div><div className="line-metric"><span>{t("warehouseStock")}</span><strong>{inventory.loading ? "—" : `${formatNumber(warehouseStock(line))} ${line.sku.unit}`}</strong></div><div className="line-metric"><span>{t("availableToShip")}</span><strong className="positive">{formatNumber(available(line))} {line.sku.unit}</strong></div><Field label={t("shipmentQuantity")}><input className="input numeric" type="number" min="0" max={available(line)} step="0.000001" disabled={!warehouseId || inventory.loading} value={quantities[line.id] ?? ""} onChange={(e) => setQuantities({ ...quantities, [line.id]: e.target.value })} placeholder="0" /></Field></div>)}</div>
          {user.role === "FINANCE" && <><label className="checkbox-row"><input type="checkbox" checked={manualOverride} onChange={(e) => { setManualOverride(e.target.checked); setQuantities({}); }} /><span>{t("manualOverride")}<small>{t("manualOverrideHelp")}</small></span></label>{manualOverride && <Field label={t("overrideReason")} required><textarea className="input" value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} placeholder={t("overrideReasonPlaceholder")} /></Field>}</>}
        </>}
        {orders.error && <div className="form-error">{orders.error.message}</div>}{formError && <div className="form-error">{formError}</div>}
      </form>
    </Modal>
    <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.number ?? ""} subtitle={`${selected?.salesOrder.number ?? ""} · ${selected?.customerName ?? ""}`} size="xl">
      {selected && <><DetailGrid items={[{ label: t("shipmentDate"), value: formatDate(selected.shipmentDate, true) }, { label: t("shippingWarehouse"), value: `${selected.warehouse.name} · ${selected.warehouse.code}` }, { label: t("detailedAddress"), value: selected.warehouse.address, wide: true }, { label: t("actualRevenue"), value: formatMoney(selected.actualRevenueCny) }, { label: t("actualProfit"), value: <strong className="positive">{formatMoney(selected.actualProfitCny)}</strong> }, { label: t("contact"), value: `${selected.customerContact} · ${selected.customerPhone}` }, { label: t("address"), value: `${selected.customerAddress}, ${selected.customerCountry}`, wide: true }, ...(selected.manualOverride ? [{ label: t("overrideReason"), value: selected.overrideReason ?? "—", wide: true }] : [])]} /><DataTable data={selected.lines} rowKey={(row) => row.id} columns={[
        { key: "sku", header: t("skuCode"), render: (row) => <><span className="cell-title mono">{row.sku.code}</span><span className="cell-subtitle">{row.sku.name}</span></> },
        { key: "quantity", header: t("quantity"), className: "numeric", render: (row) => `${formatNumber(row.quantity)} ${row.sku.unit}` },
        { key: "amount", header: t("amount"), className: "numeric", render: (row) => formatMoney(row.amountNgn, "NGN") },
        { key: "cost", header: t("actualCost"), className: "numeric", render: (row) => formatMoney(row.actualCostCny) },
        { key: "revenue", header: t("actualRevenue"), className: "numeric", render: (row) => formatMoney(row.actualRevenueCny) },
        { key: "profit", header: t("actualProfit"), className: "numeric", render: (row) => <strong>{formatMoney(row.actualProfitCny)}</strong> },
      ]} /></>}
    </Modal>
  </>;
}
