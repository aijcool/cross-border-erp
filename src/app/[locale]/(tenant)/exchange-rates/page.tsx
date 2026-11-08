"use client";

import { useState, type FormEvent } from "react";
import { ArrowRightLeft } from "lucide-react";
import { api, errorText, today, useApi } from "@/components/api";
import { useSession } from "@/components/app-shell";
import { actionRoles, can } from "@/components/rbac";
import type { ExchangeRate } from "@/components/types";
import { Button, CreateButton, DataTable, Field, FormGrid, Modal, PageHeader, Panel, useToast } from "@/components/ui";
import { useI18n } from "@/i18n/context";

export default function ExchangeRatesPage() {
  const { t, formatDate, formatNumber } = useI18n();
  const user = useSession();
  const { show } = useToast();
  const { data, loading, error, reload } = useApi<ExchangeRate[]>("/api/exchange-rates");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ effectiveDate: today(), revision: "1", rateNgnToCny: "" });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const current = data?.find((rate) => rate.effectiveDate.slice(0, 10) <= today()) ?? data?.[0];
  const editable = can(user.role, actionRoles.exchangeRates);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.effectiveDate || !form.rateNgnToCny || Number(form.rateNgnToCny) <= 0 || !Number.isInteger(Number(form.revision)) || Number(form.revision) < 1) { setFormError(t("validationPositive")); return; }
    setSaving(true); setFormError("");
    try {
      await api("/api/exchange-rates", { method: "POST", body: { effectiveDate: form.effectiveDate, revision: Number(form.revision), rateNgnToCny: form.rateNgnToCny } });
      show(t("rateCreated")); setOpen(false); setForm({ effectiveDate: today(), revision: "1", rateNgnToCny: "" }); reload();
    } catch (reason) { setFormError(errorText(reason)); }
    finally { setSaving(false); }
  };

  return <>
    <PageHeader title={t("exchangeRatesTitle")} subtitle={t("exchangeRatesSubtitle")} actions={editable && <CreateButton onClick={() => { setFormError(""); setOpen(true); }}>{t("newExchangeRate")}</CreateButton>} />
    {current && <div className="rate-hero"><div><div className="rate-hero-label">{t("currentRate")}</div><div className="rate-hero-value">{t("oneNgnEquals")} <span>{formatNumber(current.rateNgnToCny, 10)} CNY</span></div></div><div className="rate-hero-meta"><strong>{formatDate(current.effectiveDate)}</strong><div>{t("revision")} #{current.revision}</div></div></div>}
    <Panel title={t("navExchangeRates")} subtitle={t("rateHelp")}>
      <DataTable data={data} loading={loading} error={error} onRetry={reload} rowKey={(row) => row.id} columns={[
        { key: "date", header: t("effectiveDate"), render: (row) => <strong>{formatDate(row.effectiveDate)}</strong> },
        { key: "revision", header: t("revision"), render: (row) => <span className="tag">R{row.revision}</span> },
        { key: "pair", header: t("rateNgnToCny"), render: (row) => <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><strong>NGN</strong><ArrowRightLeft size={14} className="muted" /><strong>CNY</strong></span> },
        { key: "rate", header: t("currentRate"), className: "numeric", render: (row) => <strong>{formatNumber(row.rateNgnToCny, 10)}</strong> },
        { key: "created", header: t("createdAt"), render: (row) => formatDate(row.createdAt, true) },
      ]} />
    </Panel>
    <Modal open={open} onClose={() => setOpen(false)} title={t("newExchangeRate")} subtitle={t("rateHelp")} footer={<><Button variant="secondary" onClick={() => setOpen(false)}>{t("cancel")}</Button><Button loading={saving} onClick={create}>{t("create")}</Button></>}>
      <form onSubmit={create} className="form-stack"><FormGrid>
        <Field label={t("effectiveDate")} required><input className="input" type="date" value={form.effectiveDate} onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })} /></Field>
        <Field label={t("revision")} required><input className="input numeric" type="number" min="1" step="1" value={form.revision} onChange={(e) => setForm({ ...form, revision: e.target.value })} /></Field>
        <Field label={t("rateNgnToCny")} required className="field-span-2"><input className="input numeric" type="number" min="0.0000000001" step="0.0000000001" value={form.rateNgnToCny} onChange={(e) => setForm({ ...form, rateNgnToCny: e.target.value })} placeholder="0.0045000000" /></Field>
      </FormGrid>{formError && <div className="form-error">{formError}</div>}</form>
    </Modal>
  </>;
}
