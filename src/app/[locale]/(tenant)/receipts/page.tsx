"use client";

import { useMemo, useState, type FormEvent } from "react";
import { CheckCircle2, Split } from "lucide-react";
import { api, errorText, numberValue, today, useApi } from "@/components/api";
import { useSession } from "@/components/app-shell";
import { actionRoles, can } from "@/components/rbac";
import { SearchSelect } from "@/components/search-select";
import type { Customer, Receipt, SalesOrder } from "@/components/types";
import { Button, CreateButton, DataTable, DetailGrid, Field, FormGrid, Modal, PageHeader, Panel, SearchInput, StatusBadge, Toolbar, useToast } from "@/components/ui";
import { useI18n } from "@/i18n/context";

export default function ReceiptsPage() {
  const { t, formatDate, formatMoney, formatNumber } = useI18n();
  const user = useSession();
  const { show } = useToast();
  const receipts = useApi<Receipt[]>("/api/receipts");
  const orders = useApi<SalesOrder[]>("/api/sales-orders");
  const customers = useApi<Customer[]>("/api/customers");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({ customerId: "", receiptDate: today(), amountNgn: "" });
  const [selected, setSelected] = useState<Receipt | null>(null);
  const [history, setHistory] = useState<Receipt | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const editable = can(user.role, actionRoles.receipts);
  const filtered = useMemo(() => receipts.data?.filter((row) => `${row.number} ${row.customer.name}`.toLowerCase().includes(search.toLowerCase())) ?? null, [receipts.data, search]);
  const receiptBalance = selected ? Math.max(0, numberValue(selected.amountNgn) - numberValue(selected.allocatedAmountNgn)) : 0;
  const eligibleOrders = useMemo(() => (orders.data ?? []).filter((order) => order.customerId === selected?.customerId && numberValue(order.totalAmountNgn) > numberValue(order.allocatedAmountNgn)), [orders.data, selected]);
  const selectedAllocations = eligibleOrders.filter((order) => checked[order.id] && numberValue(amounts[order.id]) > 0);
  const selectedTotal = selectedAllocations.reduce((sum, order) => sum + numberValue(amounts[order.id]), 0);
  const fxPreview = selectedAllocations.reduce((sum, order) => sum + numberValue(amounts[order.id]) * (numberValue(selected?.receiptRateNgnToCny ?? 0) - numberValue(order.orderRateNgnToCny)), 0);

  const openCreate = () => { setCreateForm({ customerId: "", receiptDate: today(), amountNgn: "" }); setFormError(""); setCreateOpen(true); };
  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (!createForm.customerId || !createForm.receiptDate || numberValue(createForm.amountNgn) <= 0) { setFormError(t("validationRequired")); return; }
    setSaving(true); setFormError("");
    try { await api("/api/receipts", { method: "POST", body: createForm }); show(t("receiptCreated")); setCreateOpen(false); receipts.reload(); }
    catch (reason) { setFormError(errorText(reason)); }
    finally { setSaving(false); }
  };
  const openAllocation = (receipt: Receipt) => {
    setSelected(receipt); setChecked({}); setAmounts({}); setFormError("");
  };
  const toggleOrder = (order: SalesOrder) => {
    const next = !checked[order.id];
    setChecked({ ...checked, [order.id]: next });
    if (next && !amounts[order.id]) {
      const balance = numberValue(order.totalAmountNgn) - numberValue(order.allocatedAmountNgn);
      setAmounts((current) => ({ ...current, [order.id]: Math.min(balance, receiptBalance).toFixed(2) }));
    }
  };
  const allocate = async (event: FormEvent) => {
    event.preventDefault();
    if (!selected || !selectedAllocations.length || selectedTotal <= 0) { setFormError(t("validationAllocation")); return; }
    if (selectedTotal > receiptBalance || selectedAllocations.some((order) => numberValue(amounts[order.id]) > numberValue(order.totalAmountNgn) - numberValue(order.allocatedAmountNgn))) { setFormError(t("validationAllocation")); return; }
    setSaving(true); setFormError("");
    try {
      await api(`/api/receipts/${selected.id}/allocations`, { method: "POST", body: { allocations: selectedAllocations.map((order) => ({ salesOrderId: order.id, amountNgn: amounts[order.id] })) } });
      show(t("allocationCreated")); setSelected(null); receipts.reload(); orders.reload();
    } catch (reason) { setFormError(errorText(reason)); }
    finally { setSaving(false); }
  };

  return <>
    <PageHeader title={t("receiptsTitle")} subtitle={t("receiptsSubtitle")} actions={editable && <CreateButton onClick={openCreate}>{t("newReceipt")}</CreateButton>} />
    <Panel>
      <Toolbar><SearchInput value={search} onChange={setSearch} placeholder={`${t("receiptNumber")} / ${t("customerName")}`} /><span className="toolbar-spacer" /><span className="tag">{filtered?.length ?? 0} {t("navReceipts")}</span></Toolbar>
      <DataTable data={filtered} loading={receipts.loading} error={receipts.error} onRetry={receipts.reload} rowKey={(row) => row.id} onRowClick={setHistory} columns={[
        { key: "number", header: t("receiptNumber"), render: (row) => <><span className="cell-title mono">{row.number}</span><span className="cell-subtitle">{formatDate(row.receiptDate)}</span></> },
        { key: "customer", header: t("customer"), render: (row) => <strong>{row.customer.name}</strong> },
        { key: "amount", header: t("receiptAmount"), className: "numeric", render: (row) => <strong>{formatMoney(row.amountNgn, "NGN")}</strong> },
        { key: "allocated", header: t("allocatedAmount"), className: "numeric", render: (row) => formatMoney(row.allocatedAmountNgn, "NGN") },
        { key: "balance", header: t("availableBalance"), className: "numeric", render: (row) => <strong className={numberValue(row.amountNgn) > numberValue(row.allocatedAmountNgn) ? "positive" : ""}>{formatMoney(numberValue(row.amountNgn) - numberValue(row.allocatedAmountNgn), "NGN")}</strong> },
        { key: "rate", header: t("receiptRate"), className: "numeric", render: (row) => formatNumber(row.receiptRateNgnToCny, 6) },
        { key: "status", header: t("status"), render: (row) => <StatusBadge status={row.status} /> },
        { key: "actions", header: t("actions"), className: "cell-actions", render: (row) => editable && numberValue(row.amountNgn) > numberValue(row.allocatedAmountNgn) ? <Button size="sm" variant="secondary" onClick={() => openAllocation(row)}><Split size={14} />{t("allocate")}</Button> : <Button size="sm" variant="ghost" onClick={() => setHistory(row)}>{t("viewDetails")}</Button> },
      ]} />
    </Panel>
    <Modal open={createOpen} onClose={() => setCreateOpen(false)} title={t("newReceipt")} subtitle={t("receiptsSubtitle")} footer={<><Button variant="secondary" onClick={() => setCreateOpen(false)}>{t("cancel")}</Button><Button loading={saving} onClick={create}>{t("submit")}</Button></>}>
      <form onSubmit={create} className="form-stack"><FormGrid>
        <Field label={t("customer")} required className="field-span-2"><SearchSelect value={createForm.customerId} onChange={(customerId) => setCreateForm({ ...createForm, customerId })} options={(customers.data ?? []).filter((row) => row.active).map((row) => ({ id: row.id, label: row.name, description: `${row.contact} · ${row.country}` }))} placeholder={t("selectCustomer")} /></Field>
        <Field label={t("receiptDate")} required hint={t("rateHelp")}><input className="input" type="date" value={createForm.receiptDate} onChange={(e) => setCreateForm({ ...createForm, receiptDate: e.target.value })} /></Field>
        <Field label={t("receiptAmount")} required><input className="input numeric" type="number" min="0.01" step="0.01" value={createForm.amountNgn} onChange={(e) => setCreateForm({ ...createForm, amountNgn: e.target.value })} placeholder="0.00" /></Field>
      </FormGrid>{formError && <div className="form-error">{formError}</div>}</form>
    </Modal>
    <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={t("allocationTitle")} subtitle={`${selected?.number ?? ""} · ${selected?.customer.name ?? ""}`} size="lg" footer={<><span className="footer-summary">{t("selectedTotal")} <strong>{formatMoney(selectedTotal, "NGN")}</strong></span><Button variant="secondary" onClick={() => setSelected(null)}>{t("cancel")}</Button><Button loading={saving} onClick={allocate}>{t("confirm")}</Button></>}>
      {selected && <form onSubmit={allocate} className="form-stack">
        <div className="allocation-summary"><div className="mini-stat"><span>{t("availableBalance")}</span><strong>{formatMoney(receiptBalance, "NGN")}</strong></div><div className="mini-stat"><span>{t("remainingAfter")}</span><strong>{formatMoney(receiptBalance - selectedTotal, "NGN")}</strong></div><div className="mini-stat"><span>{t("fxPreview")}</span><strong className={fxPreview >= 0 ? "positive" : "negative"}>{formatMoney(fxPreview)}</strong></div></div>
        <div><h3 className="detail-section-title">{t("selectOrders")}</h3>{orders.loading ? <div className="skeleton" /> : eligibleOrders.length ? eligibleOrders.map((order) => {
          const balance = numberValue(order.totalAmountNgn) - numberValue(order.allocatedAmountNgn);
          const amount = numberValue(amounts[order.id]);
          const lineFx = amount * (numberValue(selected.receiptRateNgnToCny) - numberValue(order.orderRateNgnToCny));
          return <div className="allocation-order" key={order.id}><div className="allocation-order-head"><input id={`order-${order.id}`} type="checkbox" checked={Boolean(checked[order.id])} onChange={() => toggleOrder(order)} /><label htmlFor={`order-${order.id}`}><strong className="mono">{order.number}</strong><small>{formatDate(order.orderDate)} · {t("orderBalance")} {formatMoney(balance, "NGN")}</small></label><strong>{formatMoney(balance, "NGN")}</strong></div>{checked[order.id] && <div className="allocation-order-input"><Field label={t("allocationAmount")} required><input autoFocus className="input numeric" type="number" min="0.01" max={balance} step="0.01" value={amounts[order.id] ?? ""} onChange={(e) => setAmounts({ ...amounts, [order.id]: e.target.value })} /></Field><div className="mini-stat"><span>{t("fxPreview")}</span><strong className={lineFx >= 0 ? "positive" : "negative"}>{formatMoney(lineFx)}</strong></div></div>}</div>;
        }) : <div className="empty-state"><CheckCircle2 size={24} className="positive" /><p>{t("noOutstandingOrders")}</p></div>}</div>
        {orders.error && <div className="form-error">{orders.error.message}</div>}{formError && <div className="form-error">{formError}</div>}
      </form>}
    </Modal>
    <Modal open={Boolean(history)} onClose={() => setHistory(null)} title={history?.number ?? ""} subtitle={history?.customer.name} size="lg">
      {history && <><DetailGrid items={[{ label: t("receiptDate"), value: formatDate(history.receiptDate) }, { label: t("receiptAmount"), value: formatMoney(history.amountNgn, "NGN") }, { label: t("availableBalance"), value: formatMoney(numberValue(history.amountNgn) - numberValue(history.allocatedAmountNgn), "NGN") }, { label: t("receiptRate"), value: history.receiptRateNgnToCny }, { label: t("status"), value: <StatusBadge status={history.status} /> }]} /><h3 className="detail-section-title">{t("allocationHistory")}</h3><DataTable data={history.allocations} rowKey={(row) => row.id} columns={[
        { key: "order", header: t("orderNumber"), render: (row) => <strong className="mono">{row.salesOrder?.number ?? row.salesOrderId.slice(0, 8)}</strong> },
        { key: "amount", header: t("allocationAmount"), className: "numeric", render: (row) => formatMoney(row.amountNgn, "NGN") },
        { key: "receiptCny", header: t("actualRevenue"), className: "numeric", render: (row) => formatMoney(row.amountCnyAtReceipt) },
        { key: "fx", header: t("exchangeGainLoss"), className: "numeric", render: (row) => <strong className={numberValue(row.exchangeGainLossCny) >= 0 ? "positive" : "negative"}>{formatMoney(row.exchangeGainLossCny)}</strong> },
        { key: "date", header: t("createdAt"), render: (row) => formatDate(row.createdAt, true) },
      ]} /></>}
    </Modal>
  </>;
}
