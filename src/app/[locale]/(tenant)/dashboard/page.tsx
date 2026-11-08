"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ArrowDownToLine, ArrowUpRight, Boxes, CircleDollarSign, Coins, PackageCheck, ReceiptText, ShoppingCart, TrendingUp, WalletCards } from "lucide-react";
import { numberValue, useApi } from "@/components/api";
import { useSession } from "@/components/app-shell";
import { can, pageRoles } from "@/components/rbac";
import type { DashboardData, Receipt, SalesOrder, Shipment } from "@/components/types";
import { EmptyState, ErrorState, PageHeader, Panel, StatCard } from "@/components/ui";
import { useI18n } from "@/i18n/context";

export default function DashboardPage() {
  const { t, locale, formatMoney, formatNumber, formatDate } = useI18n();
  const user = useSession();
  const dashboard = useApi<DashboardData>("/api/dashboard");
  const orders = useApi<SalesOrder[]>("/api/sales-orders");
  const canViewReceipts = ["TENANT_ADMIN", "SALES", "FINANCE", "MANAGER"].includes(user.role);
  const receipts = useApi<Receipt[]>(canViewReceipts ? "/api/receipts" : null);
  const shipments = useApi<Shipment[]>("/api/shipments");
  const data = dashboard.data;

  const trend = useMemo(() => {
    const groups = new Map<string, number>();
    for (const order of orders.data ?? []) {
      const key = order.orderDate.slice(0, 10);
      groups.set(key, (groups.get(key) ?? 0) + numberValue(order.totalAmountNgn));
    }
    return Array.from(groups, ([date, value]) => ({ date, value })).sort((a, b) => a.date.localeCompare(b.date)).slice(-8);
  }, [orders.data]);
  const chart = useMemo(() => {
    if (!trend.length) return { points: "", area: "", max: 0 };
    const max = Math.max(...trend.map((item) => item.value), 1);
    const points = trend.map((item, index) => {
      const x = trend.length === 1 ? 300 : 20 + index * (560 / (trend.length - 1));
      const y = 145 - (item.value / max) * 115;
      return { x, y, ...item };
    });
    return { points: points.map((point) => `${point.x},${point.y}`).join(" "), area: `20,155 ${points.map((point) => `${point.x},${point.y}`).join(" ")} 580,155`, max, dots: points };
  }, [trend]);
  const estimatedRevenue = numberValue(data?.sales.estimatedRevenueCny ?? 0);
  const actualRevenue = numberValue(data?.shipments.actualRevenueCny ?? 0);
  const actualShare = estimatedRevenue + actualRevenue > 0 ? actualRevenue / (estimatedRevenue + actualRevenue) * 100 : 0;

  if (dashboard.error) return <><PageHeader title={t("dashboardTitle")} subtitle={t("dashboardSubtitle")} /><Panel><ErrorState error={dashboard.error} onRetry={dashboard.reload} /></Panel></>;

  return <>
    <PageHeader title={t("dashboardTitle")} subtitle={t("dashboardSubtitle")} actions={<span className="environment-pill"><span />{t(`role_${user.role}`)} · {user.name}</span>} />
    <div className="stats-grid">
      <StatCard label={t("salesNgn")} value={data ? formatMoney(data.sales.totalNgn, "NGN") : "—"} hint={`${formatNumber(data?.counts.salesOrders ?? 0, 0)} ${t("orderCount")}`} icon={<ShoppingCart size={16} />} />
      <StatCard label={t("salesCny")} value={data ? formatMoney(data.sales.estimatedRevenueCny) : "—"} hint={t("estimatedRevenue")} icon={<CircleDollarSign size={16} />} tone="indigo" />
      <StatCard label={t("estimatedProfit")} value={data ? formatMoney(data.sales.estimatedProfitCny) : "—"} hint={`${t("actualProfit")} · ${data ? formatMoney(data.shipments.actualProfitCny) : "—"}`} icon={<TrendingUp size={16} />} tone="amber" />
      <StatCard label={t("inventoryValue")} value={data ? formatMoney(data.inventory.valueCny) : "—"} hint={`${formatNumber(data?.counts.skus ?? 0, 0)} ${t("skuCount")}`} icon={<Boxes size={16} />} tone="rose" />
      <StatCard label={t("receiptsNgn")} value={data ? formatMoney(data.receipts.totalNgn, "NGN") : "—"} hint={`${t("unallocatedNgn")} · ${data ? formatMoney(data.receipts.unallocatedNgn, "NGN") : "—"}`} icon={<WalletCards size={16} />} />
      <StatCard label={t("outstandingNgn")} value={data ? formatMoney(data.sales.outstandingNgn, "NGN") : "—"} hint={t("collectionProgress")} icon={<ReceiptText size={16} />} tone="indigo" />
      <StatCard label={t("exchangeGainLoss")} value={data ? formatMoney(data.receipts.exchangeGainLossCny) : "—"} hint={t("receiptsTitle")} icon={<Coins size={16} />} tone={numberValue(data?.receipts.exchangeGainLossCny ?? 0) >= 0 ? "teal" : "rose"} />
      <StatCard label={t("actualRevenue")} value={data ? formatMoney(data.shipments.actualRevenueCny) : "—"} hint={`${formatNumber(data?.counts.shipments ?? 0, 0)} ${t("shipmentCount")}`} icon={<PackageCheck size={16} />} tone="amber" />
    </div>
    <div className="count-strip"><span>{t("customerCount")}<strong>{formatNumber(data?.counts.customers ?? 0, 0)}</strong></span><span>{t("purchaseTotal")}<strong>{data ? formatMoney(data.purchases.totalCny) : "—"}</strong></span><span>{t("unallocatedNgn")}<strong>{data ? formatMoney(data.receipts.unallocatedNgn, "NGN") : "—"}</strong></span><span>{t("tenantId")}<strong className="mono">{user.tenantId?.slice(0, 8)}</strong></span></div>
    <div className="dashboard-grid">
      <Panel title={t("salesTrend")} subtitle={t("salesTrendDescription")}>
        <div className="chart-container">{orders.error ? <ErrorState error={orders.error} onRetry={orders.reload} /> : trend.length ? <><svg className="line-chart" viewBox="0 0 600 165" preserveAspectRatio="none" role="img" aria-label={t("salesTrend")}>
          <defs><linearGradient id="sales-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#14b8a6" stopOpacity=".24" /><stop offset="1" stopColor="#14b8a6" stopOpacity=".01" /></linearGradient></defs>
          {[30, 68, 106, 145].map((y) => <line key={y} x1="20" x2="580" y1={y} y2={y} stroke="#edf1f4" strokeWidth="1" />)}
          <polygon points={chart.area} fill="url(#sales-area)" /><polyline points={chart.points} fill="none" stroke="#0d9488" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          {chart.dots?.map((point) => <g key={point.date}><circle cx={point.x} cy={point.y} r="4" fill="white" stroke="#0d9488" strokeWidth="2" vectorEffect="non-scaling-stroke" /><title>{`${point.date}: ${formatMoney(point.value, "NGN")}`}</title></g>)}
        </svg><div className="chart-labels">{trend.map((item) => <span key={item.date}>{new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(item.date))}</span>)}</div></> : <EmptyState title={t("noChartData")} description={t("noDataDescription")} />}</div>
      </Panel>
      <Panel title={t("revenueMix")} subtitle={`${t("vsEstimated")} / ${t("vsActual")}`}>
        {estimatedRevenue + actualRevenue > 0 ? <div className="donut-wrap"><div className="donut" style={{ background: `conic-gradient(#6366f1 0 ${actualShare}%, #14b8a6 ${actualShare}% 100%)` }}><div className="donut-center"><strong>{formatNumber(actualShare, 0)}%</strong><span>{t("vsActual")}</span></div></div><div className="chart-legend"><div className="legend-item"><span className="legend-dot" style={{ background: "#6366f1" }} /><span>{t("actualRevenue")}</span><strong>{formatMoney(actualRevenue)}</strong></div><div className="legend-item"><span className="legend-dot" style={{ background: "#14b8a6" }} /><span>{t("estimatedRevenue")}</span><strong>{formatMoney(estimatedRevenue)}</strong></div></div></div> : <EmptyState title={t("noChartData")} />}
      </Panel>
    </div>
    <div className="dashboard-grid">
      <Panel title={t("recentOrders")} action={can(user.role, pageRoles["sales-orders"]) && <Link className="inline-link" href={`/${locale}/sales-orders`}>{t("viewAll")}<ArrowUpRight size={13} /></Link>}>
        <div className="recent-list">{orders.data?.length ? orders.data.slice(0, 5).map((order) => <div className="recent-item" key={order.id}><span className="recent-icon"><ShoppingCart size={16} /></span><div className="recent-main"><strong className="mono">{order.number}</strong><span>{order.customer.name} · {formatDate(order.orderDate)}</span></div><div className="recent-amount">{formatMoney(order.totalAmountNgn, "NGN")}<small>{formatMoney(order.estimatedProfitCny)}</small></div></div>) : <EmptyState />}</div>
      </Panel>
      {canViewReceipts ? <Panel title={t("recentReceipts")} action={can(user.role, pageRoles.receipts) && <Link className="inline-link" href={`/${locale}/receipts`}>{t("viewAll")}<ArrowUpRight size={13} /></Link>}>
        <div className="recent-list">{receipts.data?.length ? receipts.data.slice(0, 5).map((receipt) => <div className="recent-item" key={receipt.id}><span className="recent-icon"><ArrowDownToLine size={16} /></span><div className="recent-main"><strong className="mono">{receipt.number}</strong><span>{receipt.customer.name} · {formatDate(receipt.receiptDate)}</span></div><div className="recent-amount">{formatMoney(receipt.amountNgn, "NGN")}<small>{formatMoney(receipt.allocatedAmountNgn, "NGN")} · {t("allocatedAmount")}</small></div></div>) : <EmptyState />}</div>
      </Panel> : <Panel title={t("recentShipments")} action={<Link className="inline-link" href={`/${locale}/shipments`}>{t("viewAll")}<ArrowUpRight size={13} /></Link>}>
        <div className="recent-list">{shipments.data?.length ? shipments.data.slice(0, 5).map((shipment) => <div className="recent-item" key={shipment.id}><span className="recent-icon"><PackageCheck size={16} /></span><div className="recent-main"><strong className="mono">{shipment.number}</strong><span>{shipment.customerName} · {formatDate(shipment.shipmentDate)}</span></div><div className="recent-amount">{formatMoney(shipment.actualRevenueCny)}<small>{formatMoney(shipment.actualProfitCny)}</small></div></div>) : <EmptyState />}</div>
      </Panel>}
    </div>
  </>;
}
