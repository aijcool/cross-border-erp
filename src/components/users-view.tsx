"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Pencil, Power } from "lucide-react";
import { api, errorText, useApi } from "@/components/api";
import { useSession } from "@/components/app-shell";
import type { ManagedUser, Role, Tenant } from "@/components/types";
import { ActiveBadge, Button, CreateButton, DataTable, Field, FormGrid, Modal, PageHeader, Panel, SearchInput, Toolbar, useToast } from "@/components/ui";
import { useI18n } from "@/i18n/context";
import type { MessageKey } from "@/i18n/zh";

const tenantRoles: Role[] = ["TENANT_ADMIN", "SALES", "WAREHOUSE", "FINANCE", "MANAGER"];
const allRoles: Role[] = ["SUPER_ADMIN", ...tenantRoles];
const blank = { name: "", email: "", password: "", role: "SALES" as Role, tenantId: "", active: true };

export function UsersView({ platform = false }: { platform?: boolean }) {
  const { t, formatDate } = useI18n();
  const current = useSession();
  const { show } = useToast();
  const [tenantFilter, setTenantFilter] = useState("");
  const tenants = useApi<Tenant[]>(platform ? "/api/tenants" : null);
  const users = useApi<ManagedUser[]>(`/api/users${platform && tenantFilter ? `?tenantId=${tenantFilter}` : ""}`);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ManagedUser | null>(null);
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const tenantMap = useMemo(() => new Map((tenants.data ?? []).map((tenant) => [tenant.id, tenant.name])), [tenants.data]);
  const filtered = useMemo(() => users.data?.filter((row) => `${row.name} ${row.email}`.toLowerCase().includes(search.toLowerCase())) ?? null, [users.data, search]);

  const openCreate = () => {
    setEditing(null); setForm({ ...blank, role: "SALES", tenantId: platform ? tenantFilter : current.tenantId ?? "" }); setFormError(""); setOpen(true);
  };
  const openEdit = (row: ManagedUser) => {
    setEditing(row); setForm({ name: row.name, email: row.email, password: "", role: row.role, tenantId: row.tenantId ?? "", active: row.active }); setFormError(""); setOpen(true);
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim() || (!editing && !/^\S+@\S+\.\S+$/.test(form.email))) { setFormError(t("validationRequired")); return; }
    if ((!editing || form.password) && form.password.length < 8) { setFormError(t("validationPassword")); return; }
    const tenantId = form.role === "SUPER_ADMIN" ? null : platform ? form.tenantId || null : current.tenantId;
    if (form.role !== "SUPER_ADMIN" && !tenantId) { setFormError(t("validationRequired")); return; }
    setSaving(true); setFormError("");
    try {
      const body: Record<string, unknown> = { name: form.name, role: form.role, tenantId, active: form.active };
      if (!editing) { body.email = form.email; body.password = form.password; }
      else if (form.password) body.password = form.password;
      await api(editing ? `/api/users/${editing.id}` : "/api/users", { method: editing ? "PATCH" : "POST", body });
      show(editing ? t("userUpdated") : t("userCreated")); setOpen(false); users.reload();
    } catch (reason) { setFormError(errorText(reason)); }
    finally { setSaving(false); }
  };
  const toggle = async (row: ManagedUser) => {
    try { await api(`/api/users/${row.id}`, { method: "PATCH", body: { active: !row.active } }); show(t("userUpdated")); users.reload(); }
    catch (reason) { show(errorText(reason), "error"); }
  };

  return <>
    <PageHeader title={platform ? t("platformUsersTitle") : t("usersTitle")} subtitle={platform ? t("platformUsersSubtitle") : t("usersSubtitle")} actions={<CreateButton onClick={openCreate}>{t("newUser")}</CreateButton>} />
    <Panel>
      <Toolbar><SearchInput value={search} onChange={setSearch} placeholder={`${t("userName")} / ${t("email")}`} />{platform && <select className="input toolbar-filter" value={tenantFilter} onChange={(e) => setTenantFilter(e.target.value)}><option value="">{t("allTenants")}</option>{tenants.data?.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.name}</option>)}</select>}<span className="toolbar-spacer" /><span className="tag">{filtered?.length ?? 0} {t("navUsers")}</span></Toolbar>
      <DataTable data={filtered} loading={users.loading} error={users.error ?? tenants.error} onRetry={users.reload} rowKey={(row) => row.id} emptyTitle={search ? t("noSearchResults") : t("noData")} columns={[
        { key: "name", header: t("userName"), render: (row) => <div style={{ display: "flex", alignItems: "center", gap: 9 }}><span className="avatar avatar-small">{row.name.slice(0, 1).toUpperCase()}</span><div><span className="cell-title">{row.name}</span><span className="cell-subtitle">{row.email}</span></div></div> },
        { key: "role", header: t("role"), render: (row) => <span className={`badge ${row.role === "SUPER_ADMIN" ? "badge-indigo" : "badge-neutral"}`}>{t(`role_${row.role}` as MessageKey)}</span> },
        { key: "tenant", header: t("tenant"), render: (row) => row.tenantId ? <><strong>{tenantMap.get(row.tenantId) ?? (row.tenantId === current.tenantId ? t("tenantWorkspace") : row.tenantId.slice(0, 8))}</strong><span className="cell-subtitle mono">{row.tenantId.slice(0, 8)}</span></> : <span>{t("noTenant")}</span> },
        { key: "status", header: t("status"), render: (row) => <ActiveBadge active={row.active} /> },
        { key: "created", header: t("createdAt"), render: (row) => formatDate(row.createdAt) },
        { key: "actions", header: t("actions"), className: "cell-actions", render: (row) => <><Button variant="ghost" size="sm" onClick={() => openEdit(row)}><Pencil size={14} />{t("edit")}</Button><Button variant="ghost" size="sm" disabled={row.id === current.id && row.active} onClick={() => toggle(row)}><Power size={14} />{row.active ? t("disable") : t("enable")}</Button></> },
      ]} />
    </Panel>
    <Modal open={open} onClose={() => setOpen(false)} title={editing ? t("editUser") : t("newUser")} subtitle={editing?.email} size="lg" footer={<><Button variant="secondary" onClick={() => setOpen(false)}>{t("cancel")}</Button><Button loading={saving} onClick={save}>{t("save")}</Button></>}>
      <form onSubmit={save} className="form-stack"><FormGrid>
        <Field label={t("userName")} required><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label={t("email")} required><input className="input" type="email" value={form.email} disabled={Boolean(editing)} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder={t("emailPlaceholder")} /></Field>
        <Field label={t("role")} required><select className="input" value={form.role} onChange={(e) => { const role = e.target.value as Role; setForm({ ...form, role, tenantId: role === "SUPER_ADMIN" ? "" : form.tenantId }); }}>{(platform ? allRoles : tenantRoles).map((role) => <option key={role} value={role}>{t(`role_${role}` as MessageKey)}</option>)}</select></Field>
        {form.role !== "SUPER_ADMIN" && <Field label={t("tenant")} required>{platform ? <select className="input" value={form.tenantId} onChange={(e) => setForm({ ...form, tenantId: e.target.value })}><option value="">{t("selectTenant")}</option>{tenants.data?.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.name} · {tenant.slug}</option>)}</select> : <input className="input mono" value={current.tenantId ?? ""} disabled />}</Field>}
        <Field label={editing ? t("newPassword") : t("password")} required={!editing} hint={editing ? t("passwordKeepHint") : t("validationPassword")} className="field-span-2"><input className="input" type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
      </FormGrid><label className="checkbox-row"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} disabled={editing?.id === current.id} />{t("active")}</label>{formError && <div className="form-error">{formError}</div>}</form>
    </Modal>
  </>;
}
