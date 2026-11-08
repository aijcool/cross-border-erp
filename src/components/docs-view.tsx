"use client";

import { useRef, useState } from "react";
import { AlertCircle, BookOpen, Calculator, CheckCircle2, Clock3, Film, ListVideo, Play, Rocket, ShieldCheck } from "lucide-react";
import { useI18n } from "@/i18n/context";
import type { MessageKey } from "@/i18n/zh";
import type { Role } from "./types";
import { PageHeader, Panel } from "./ui";

const chapters: Array<{ time: string; seconds: number; title: MessageKey }> = [
  { time: "00:00", seconds: 0, title: "docsChapterLogin" },
  { time: "00:13", seconds: 13, title: "docsChapterMasterData" },
  { time: "00:20", seconds: 20, title: "docsChapterOrderFlow" },
  { time: "00:34", seconds: 34, title: "docsChapterCashShipment" },
  { time: "01:00", seconds: 60, title: "docsChapterReportsAdmin" },
];
const steps: Array<{ title: MessageKey; body: MessageKey }> = [
  { title: "docsStep1Title", body: "docsStep1Body" },
  { title: "docsStep2Title", body: "docsStep2Body" },
  { title: "docsStep3Title", body: "docsStep3Body" },
  { title: "docsStep4Title", body: "docsStep4Body" },
  { title: "docsStep5Title", body: "docsStep5Body" },
];
const roles: Array<{ role: Role; scopes: MessageKey[]; permission: MessageKey; readonly?: boolean }> = [
  { role: "TENANT_ADMIN", scopes: ["docsScopeAllTenant"], permission: "docsPermissionFull" },
  { role: "SALES", scopes: ["navCustomers", "navSalesOrders"], permission: "docsPermissionOperate" },
  { role: "WAREHOUSE", scopes: ["navProducts", "navPurchases", "navInventory", "navShipments"], permission: "docsPermissionOperate" },
  { role: "FINANCE", scopes: ["navExchangeRates", "navReceipts", "navShipments", "navApprovals"], permission: "docsPermissionFinance" },
  { role: "MANAGER", scopes: ["navDashboard", "navOperations", "navApprovals"], permission: "docsPermissionReadonly", readonly: true },
  { role: "SUPER_ADMIN", scopes: ["navTenants", "navUsers"], permission: "docsPermissionPlatform" },
];
const financeRules: Array<{ title: MessageKey; body: MessageKey }> = [
  { title: "docsFinanceRateTitle", body: "docsFinanceRateBody" },
  { title: "docsFinanceCostTitle", body: "docsFinanceCostBody" },
  { title: "docsFinanceAllocationTitle", body: "docsFinanceAllocationBody" },
  { title: "docsFinanceFxTitle", body: "docsFinanceFxBody" },
  { title: "docsFinanceShipmentTitle", body: "docsFinanceShipmentBody" },
];
const notes: Array<{ title: MessageKey; body: MessageKey }> = [
  { title: "docsNoteCreditTitle", body: "docsNoteCreditBody" },
  { title: "docsNoteApprovalTitle", body: "docsNoteApprovalBody" },
  { title: "docsNotePaymentTitle", body: "docsNotePaymentBody" },
  { title: "docsNoteOverrideTitle", body: "docsNoteOverrideBody" },
];

export function DocsView() {
  const { t } = useI18n();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoUnavailable, setVideoUnavailable] = useState(false);
  const [activeChapter, setActiveChapter] = useState(0);

  const playChapter = (seconds: number, index: number) => {
    setActiveChapter(index);
    if (!videoRef.current || videoUnavailable) return;
    videoRef.current.currentTime = seconds;
    void videoRef.current.play().catch(() => undefined);
  };

  return <div className="docs-view">
    <PageHeader title={t("docsTitle")} subtitle={t("docsSubtitle")} />

    <Panel title={t("docsVideoTitle")} subtitle={t("docsVideoDescription")} action={<span className="badge badge-indigo"><Play size={11} />{t("docsVideoKicker")}</span>} className="docs-video-panel">
      <div className="docs-video-layout">
        <div className="docs-video-main">
          <div className={`docs-video-frame ${videoUnavailable ? "is-unavailable" : ""}`}>
            <video
              ref={videoRef}
              controls
              preload="metadata"
              poster="/images/docs/tutorial-poster.png"
              playsInline
              title={t("docsVideoTitle")}
              aria-label={t("docsVideoTitle")}
              onError={() => setVideoUnavailable(true)}
              onLoadedMetadata={() => setVideoUnavailable(false)}
              onCanPlay={() => setVideoUnavailable(false)}
            >
              <source src="/videos/northstar-erp-tutorial.mp4" type="video/mp4" onError={() => setVideoUnavailable(true)} />
              {t("docsVideoUnsupported")}
            </video>
            {videoUnavailable && <div className="docs-video-unavailable" role="status">
              <span><Film size={24} /></span>
              <strong>{t("docsVideoUnavailableTitle")}</strong>
              <p>{t("docsVideoUnavailableDescription")}</p>
            </div>}
          </div>
        </div>
        <aside className="docs-chapters" aria-labelledby="docs-chapters-title">
          <div className="docs-chapters-heading"><ListVideo size={17} /><div><h3 id="docs-chapters-title">{t("docsChaptersTitle")}</h3><p>{t("docsChaptersSubtitle")}</p></div></div>
          <div className="docs-chapter-list">{chapters.map((chapter, index) => <button type="button" key={chapter.time} className={activeChapter === index ? "active" : ""} onClick={() => playChapter(chapter.seconds, index)}>
            <span className="docs-chapter-play">{activeChapter === index ? <Play size={12} fill="currentColor" /> : <Clock3 size={13} />}</span>
            <strong>{t(chapter.title)}</strong>
            <time>{chapter.time}</time>
          </button>)}</div>
        </aside>
      </div>
    </Panel>

    <section className="docs-section" aria-labelledby="docs-quick-start">
      <div className="docs-section-heading"><span><Rocket size={18} /></span><div><h2 id="docs-quick-start">{t("docsQuickStartTitle")}</h2><p>{t("docsQuickStartSubtitle")}</p></div></div>
      <div className="docs-steps">{steps.map((step, index) => <article className="docs-step" key={step.title}>
        <div className="docs-step-number">{String(index + 1).padStart(2, "0")}</div>
        <h3>{t(step.title)}</h3>
        <p>{t(step.body)}</p>
      </article>)}</div>
    </section>

    <section className="docs-section" aria-labelledby="docs-role-matrix">
      <div className="docs-section-heading"><span><ShieldCheck size={18} /></span><div><h2 id="docs-role-matrix">{t("docsRolesTitle")}</h2><p>{t("docsRolesSubtitle")}</p></div></div>
      <Panel className="docs-matrix-panel">
        <div className="table-scroll"><table className="data-table docs-role-table"><thead><tr><th>{t("docsRoleColumn")}</th><th>{t("docsScopeColumn")}</th><th>{t("docsPermissionColumn")}</th></tr></thead><tbody>
          {roles.map((row) => <tr key={row.role}><td><strong>{t(`role_${row.role}` as MessageKey)}</strong></td><td>{row.scopes.map((scope) => t(scope)).join(" / ")}</td><td><span className={`badge ${row.readonly ? "badge-neutral" : row.role === "SUPER_ADMIN" ? "badge-indigo" : "badge-success"}`}>{row.readonly ? <BookOpen size={12} /> : <CheckCircle2 size={12} />}{t(row.permission)}</span></td></tr>)}
        </tbody></table></div>
        <p className="docs-matrix-note">{t("docsRbacNote")}</p>
      </Panel>
    </section>

    <section className="docs-section" aria-labelledby="docs-finance-rules">
      <div className="docs-section-heading"><span><Calculator size={18} /></span><div><h2 id="docs-finance-rules">{t("docsFinanceTitle")}</h2><p>{t("docsFinanceSubtitle")}</p></div></div>
      <div className="docs-finance-grid">{financeRules.map((rule, index) => <article className="docs-finance-card" key={rule.title}><span className="docs-rule-index">{String(index + 1).padStart(2, "0")}</span><div><h3>{t(rule.title)}</h3><p>{t(rule.body)}</p></div></article>)}</div>
    </section>

    <section className="docs-section docs-notes-section" aria-labelledby="docs-notes">
      <div className="docs-section-heading"><span><AlertCircle size={18} /></span><div><h2 id="docs-notes">{t("docsNotesTitle")}</h2><p>{t("docsNotesSubtitle")}</p></div></div>
      <div className="docs-notes-grid">{notes.map((note) => <article className="docs-note" key={note.title}><AlertCircle size={17} /><div><h3>{t(note.title)}</h3><p>{t(note.body)}</p></div></article>)}</div>
    </section>
  </div>;
}
