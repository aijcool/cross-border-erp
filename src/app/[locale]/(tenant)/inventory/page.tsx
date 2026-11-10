"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Boxes, Coins, History } from "lucide-react";
import { numberValue, useApi } from "@/components/api";
import type { InventoryProduct, Warehouse } from "@/components/types";
import { Button, DataTable, Modal, PageHeader, Panel, SearchInput, StatCard, Toolbar } from "@/components/ui";
import { useI18n } from "@/i18n/context";
import type { MessageKey } from "@/i18n/zh";

type StockFilter = "all" | "in" | "zero";

function stockMetrics(row: InventoryProduct, warehouseId: string) {
  const stock = warehouseId ? row.warehouseStocks.find((entry) => entry.warehouseId === warehouseId) : undefined;
  const quantity = warehouseId ? stock?.stockQuantity ?? "0" : row.stockQuantity;
  const cost = warehouseId ? stock?.movingAverageCostCny ?? "0" : row.movingAverageCostCny;
  return { stock, quantity, cost, value: numberValue(quantity) * numberValue(cost) };
}

export default function InventoryPage() {
  const { t, formatNumber, formatMoney, formatDate } = useI18n();
  const [search, setSearch] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const deferred = useDeferredValue(search);
  const warehouses = useApi<Warehouse[]>("/api/warehouses");
  const { data, loading, error, reload } = useApi<InventoryProduct[]>(`/api/inventory?search=${encodeURIComponent(deferred)}${warehouseId ? `&warehouseId=${warehouseId}` : ""}`);
  const [selected, setSelected] = useState<InventoryProduct | null>(null);
  const activeWarehouses = useMemo(() => (warehouses.data ?? []).filter((warehouse) => warehouse.active), [warehouses.data]);
  const selectedWarehouse = activeWarehouses.find((warehouse) => warehouse.id === warehouseId);
  const filtered = useMemo(() => data?.filter((row) => {
    const quantity = numberValue(stockMetrics(row, warehouseId).quantity);
    return stockFilter === "all" || (stockFilter === "zero" ? quantity === 0 : quantity > 0);
  }) ?? null, [data, warehouseId, stockFilter]);
  const totals = useMemo(() => ({
    units: filtered?.reduce((sum, row) => sum + numberValue(stockMetrics(row, warehouseId).quantity), 0) ?? 0,
    value: filtered?.reduce((sum, row) => sum + stockMetrics(row, warehouseId).value, 0) ?? 0,
  }), [filtered, warehouseId]);
  const hasFilters = Boolean(search || warehouseId || stockFilter !== "all");

  return <>
    <PageHeader title={t("inventoryTitle")} subtitle={t("inventorySubtitle")} />
    <div className="stats-grid">
      <StatCard label={t("skuCount")} value={formatNumber(filtered?.length ?? 0, 0)} icon={<Boxes size={17} />} />
      <StatCard label={warehouseId ? t("selectedWarehouseStock") : t("totalUnits")} value={formatNumber(totals.units)} icon={<History size={17} />} tone="indigo" hint={selectedWarehouse ? `${selectedWarehouse.name} · ${selectedWarehouse.code}` : undefined} />
      <StatCard label={t("inventoryValue")} value={formatMoney(totals.value)} icon={<Coins size={17} />} tone="amber" />
      <StatCard label={t("inventorySummary")} value={formatMoney(totals.value)} hint={selectedWarehouse?.name ?? t("movingAverageCost")} tone="teal" />
    </div>
    <Panel>
      <Toolbar>
        <SearchInput value={search} onChange={setSearch} placeholder={t("searchProducts")} />
        <select className="input toolbar-filter" aria-label={t("filterByWarehouse")} value={warehouseId} onChange={(event) => { setWarehouseId(event.target.value); setSelected(null); }}>
          <option value="">{t("allWarehouses")}</option>
          {activeWarehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name} · {warehouse.code}</option>)}
        </select>
        <select className="input toolbar-filter" aria-label={t("stockFilter")} value={stockFilter} onChange={(event) => { setStockFilter(event.target.value as StockFilter); setSelected(null); }}>
          <option value="all">{t("allStock")}</option>
          <option value="in">{t("inStockOnly")}</option>
          <option value="zero">{t("zeroStockOnly")}</option>
        </select>
      </Toolbar>
      {warehouses.error && <div className="form-error">{warehouses.error.message}</div>}
      <DataTable data={filtered} loading={loading} error={error} onRetry={reload} rowKey={(row) => row.id} onRowClick={setSelected} emptyTitle={hasFilters ? t("noSearchResults") : t("noData")} emptyDescription={hasFilters ? t("noSearchDescription") : t("noDataDescription")} columns={[
        { key: "sku", header: t("skuCode"), render: (row) => <><span className="cell-title mono">{row.code}</span><span className="cell-subtitle">{row.name} · {row.spec}</span></> },
        { key: "stock", header: warehouseId ? t("warehouseStock") : t("stockQuantity"), className: "numeric", render: (row) => <strong>{formatNumber(stockMetrics(row, warehouseId).quantity)} {row.unit}</strong> },
        { key: "cost", header: t("movingAverageCost"), className: "numeric", render: (row) => formatMoney(stockMetrics(row, warehouseId).cost) },
        { key: "value", header: t("inventoryValue"), className: "numeric", render: (row) => <strong>{formatMoney(stockMetrics(row, warehouseId).value)}</strong> },
        { key: "updated", header: t("updatedAt"), render: (row) => { const metrics = stockMetrics(row, warehouseId); return formatDate(metrics.stock?.updatedAt ?? row.updatedAt, true); } },
        { key: "action", header: t("actions"), className: "cell-actions", render: (row) => <Button variant="ghost" size="sm" onClick={() => setSelected(row)}>{t("viewMovements")}</Button> },
      ]} />
    </Panel>
    <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={`${selected?.code ?? ""} · ${t("inventoryMovements")}`} subtitle={selected ? `${selected.name}${selectedWarehouse ? ` · ${selectedWarehouse.name} (${selectedWarehouse.code})` : ""}` : undefined} size="xl">
      {selected && <><div className="allocation-summary"><div className="mini-stat"><span>{warehouseId ? t("warehouseStock") : t("stockQuantity")}</span><strong>{formatNumber(stockMetrics(selected, warehouseId).quantity)} {selected.unit}</strong></div><div className="mini-stat"><span>{t("movingAverageCost")}</span><strong>{formatMoney(stockMetrics(selected, warehouseId).cost)}</strong></div><div className="mini-stat"><span>{t("inventoryValue")}</span><strong>{formatMoney(stockMetrics(selected, warehouseId).value)}</strong></div></div>
      <DataTable data={selected.inventoryEntries} rowKey={(row) => row.id} emptyTitle={t("noInventoryMovements")} emptyDescription={t("noInventoryMovementsDescription")} columns={[
        { key: "warehouse", header: t("warehouse"), render: (row) => <><strong>{row.warehouse.name}</strong><span className="cell-subtitle mono">{row.warehouse.code}</span></> },
        { key: "date", header: t("occurredAt"), render: (row) => formatDate(row.occurredAt, true) },
        { key: "type", header: t("movementType"), render: (row) => <span className={`badge ${row.type === "PURCHASE_IN" ? "badge-success" : "badge-indigo"}`}>{row.type === "PURCHASE_IN" ? <ArrowDownLeft size={12} /> : <ArrowUpRight size={12} />}{t(`movement_${row.type}` as MessageKey)}</span> },
        { key: "quantity", header: t("movementQuantity"), className: "numeric", render: (row) => <strong className={numberValue(row.quantity) >= 0 ? "positive" : "negative"}>{numberValue(row.quantity) > 0 ? "+" : ""}{formatNumber(row.quantity)}</strong> },
        { key: "cost", header: t("unitCostCny"), className: "numeric", render: (row) => formatMoney(row.unitCostCny) },
        { key: "balance", header: t("balanceQuantity"), className: "numeric", render: (row) => formatNumber(row.balanceQuantity) },
        { key: "ref", header: t("reference"), render: (row) => <span className="mono muted">{t(`document_${row.referenceType}` as MessageKey)} · {row.referenceId.slice(0, 8)}</span> },
      ]} /></>}
    </Modal>
  </>;
}
