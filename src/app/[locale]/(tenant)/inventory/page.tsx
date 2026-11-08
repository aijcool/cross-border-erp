"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Boxes, Coins, History } from "lucide-react";
import { numberValue, useApi } from "@/components/api";
import type { InventoryProduct } from "@/components/types";
import { Button, DataTable, Modal, PageHeader, Panel, SearchInput, StatCard, Toolbar } from "@/components/ui";
import { useI18n } from "@/i18n/context";
import type { MessageKey } from "@/i18n/zh";

export default function InventoryPage() {
  const { t, formatNumber, formatMoney, formatDate } = useI18n();
  const [search, setSearch] = useState("");
  const deferred = useDeferredValue(search);
  const { data, loading, error, reload } = useApi<InventoryProduct[]>(`/api/inventory?search=${encodeURIComponent(deferred)}`);
  const [selected, setSelected] = useState<InventoryProduct | null>(null);
  const totals = useMemo(() => ({
    units: data?.reduce((sum, row) => sum + numberValue(row.stockQuantity), 0) ?? 0,
    value: data?.reduce((sum, row) => sum + numberValue(row.stockQuantity) * numberValue(row.movingAverageCostCny), 0) ?? 0,
  }), [data]);

  return <>
    <PageHeader title={t("inventoryTitle")} subtitle={t("inventorySubtitle")} />
    <div className="stats-grid">
      <StatCard label={t("skuCount")} value={formatNumber(data?.length ?? 0, 0)} icon={<Boxes size={17} />} />
      <StatCard label={t("totalUnits")} value={formatNumber(totals.units)} icon={<History size={17} />} tone="indigo" />
      <StatCard label={t("inventoryValue")} value={formatMoney(totals.value)} icon={<Coins size={17} />} tone="amber" />
      <StatCard label={t("inventorySummary")} value={formatMoney(totals.value)} hint={t("movingAverageCost")} tone="teal" />
    </div>
    <Panel>
      <Toolbar><SearchInput value={search} onChange={setSearch} placeholder={t("searchProducts")} /></Toolbar>
      <DataTable data={data} loading={loading} error={error} onRetry={reload} rowKey={(row) => row.id} onRowClick={setSelected} columns={[
        { key: "sku", header: t("skuCode"), render: (row) => <><span className="cell-title mono">{row.code}</span><span className="cell-subtitle">{row.name} · {row.spec}</span></> },
        { key: "stock", header: t("stockQuantity"), className: "numeric", render: (row) => <strong>{formatNumber(row.stockQuantity)} {row.unit}</strong> },
        { key: "cost", header: t("movingAverageCost"), className: "numeric", render: (row) => formatMoney(row.movingAverageCostCny) },
        { key: "value", header: t("inventoryValue"), className: "numeric", render: (row) => <strong>{formatMoney(numberValue(row.stockQuantity) * numberValue(row.movingAverageCostCny))}</strong> },
        { key: "updated", header: t("updatedAt"), render: (row) => formatDate(row.updatedAt, true) },
        { key: "action", header: t("actions"), className: "cell-actions", render: (row) => <Button variant="ghost" size="sm" onClick={() => setSelected(row)}>{t("viewMovements")}</Button> },
      ]} />
    </Panel>
    <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={`${selected?.code ?? ""} · ${t("inventoryMovements")}`} subtitle={selected?.name} size="xl">
      {selected && <><div className="allocation-summary"><div className="mini-stat"><span>{t("stockQuantity")}</span><strong>{formatNumber(selected.stockQuantity)} {selected.unit}</strong></div><div className="mini-stat"><span>{t("movingAverageCost")}</span><strong>{formatMoney(selected.movingAverageCostCny)}</strong></div><div className="mini-stat"><span>{t("inventoryValue")}</span><strong>{formatMoney(numberValue(selected.stockQuantity) * numberValue(selected.movingAverageCostCny))}</strong></div></div>
      <DataTable data={selected.inventoryEntries} rowKey={(row) => row.id} columns={[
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
