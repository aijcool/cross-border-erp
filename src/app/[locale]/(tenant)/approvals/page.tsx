"use client";

import { useState } from "react";
import { Check, ClipboardCheck, Landmark, UserCheck } from "lucide-react";
import { useApi } from "@/components/api";
import type { ApprovalLog } from "@/components/types";
import { DataTable, PageHeader, Panel, StatusBadge } from "@/components/ui";
import { useI18n } from "@/i18n/context";
import type { MessageKey } from "@/i18n/zh";

export default function ApprovalsPage() {
  const { t, formatDate } = useI18n();
  const [type, setType] = useState("");
  const { data, loading, error, reload } = useApi<ApprovalLog[]>(`/api/approvals${type ? `?documentType=${type}` : ""}`);

  return <>
    <PageHeader title={t("approvalsTitle")} subtitle={t("approvalsSubtitle")} />
    <Panel title={t("approvalTimeline")}>
      <div className="approval-flow">
        <div className="approval-step"><span className="approval-step-icon"><UserCheck size={17} /></span><strong>01 · {t("stage_SUPERVISOR")}</strong><span>{t("role_MANAGER")}</span></div>
        <div className="approval-step"><span className="approval-step-icon"><Landmark size={17} /></span><strong>02 · {t("stage_FINANCE")}</strong><span>{t("role_FINANCE")}</span></div>
        <div className="approval-step"><span className="approval-step-icon"><ClipboardCheck size={17} /></span><strong>03 · {t("stage_GENERAL_MANAGER")}</strong><span>{t("role_TENANT_ADMIN")}</span></div>
      </div>
    </Panel>
    <Panel>
      <div className="toolbar"><select className="input toolbar-filter" value={type} onChange={(e) => setType(e.target.value)}><option value="">{t("all")} · {t("documentType")}</option><option value="PURCHASE">{t("document_PURCHASE")}</option><option value="SALES_ORDER">{t("document_SALES_ORDER")}</option><option value="SHIPMENT">{t("document_SHIPMENT")}</option></select></div>
      <DataTable data={data} loading={loading} error={error} onRetry={reload} rowKey={(row) => row.id} columns={[
        { key: "document", header: t("documentNumber"), render: (row) => <><span className="cell-title mono">{row.documentNo}</span><span className="cell-subtitle">{t(`document_${row.documentType}` as MessageKey)}</span></> },
        { key: "sequence", header: t("sequence"), render: (row) => <span className="tag">0{row.sequence}</span> },
        { key: "stage", header: t("approvalStage"), render: (row) => <strong>{t(`stage_${row.stage}` as MessageKey)}</strong> },
        { key: "actor", header: t("actorRole"), render: (row) => t(`role_${row.actorRole}` as MessageKey) },
        { key: "status", header: t("status"), render: (row) => <StatusBadge status={row.status} /> },
        { key: "time", header: t("createdAt"), render: (row) => formatDate(row.createdAt, true) },
        { key: "result", header: t("approvalStatus"), render: () => <span className="positive" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><Check size={14} />{t("status_AUTO_APPROVED")}</span> },
      ]} />
    </Panel>
  </>;
}
