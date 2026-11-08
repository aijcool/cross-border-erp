"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Building2, Pencil, Power, Users, UserCheck } from "lucide-react";
import { api, errorText, useApi } from "@/components/api";
import type { ManagedUser, Tenant } from "@/components/types";
import { Button, CreateButton, DataTable, Field, FormGrid, Modal, PageHeader, Panel, SearchInput, StatCard, StatusBadge, Toolbar, useToast } from "@/components/ui";
import { useI18n } from "@/i18n/context";

const blank = { name: "", slug: "", status: "ACTIVE" as "ACTIVE" | "SUSPENDED", createAdmin: true, adminName: "", adminEmail: "", adminPassword: "" };

export default function AdminPage() {
  const { t, formatDate } = useI18n();
  const { show } = useToast();
  const tenants = useApi<Tenant[]>("/api/tenants");
  const users = useApi<ManagedUser[]>("/api/users");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Tenant | null>(null);
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const filtered = useMemo(() => tenants.data?.filter((row) => `${row.name} ${row.slug}`.toLowerCase().includes(search.toLowerCase())) ?? null, [tenants.data, search]);
  const activeTenants = tenants.data?.filter((row) => row.status === "ACTIVE").length ?? 0;
  const activeUsers = users.data?.filter((row) => row.active).length ?? 0;

  const openCreate = () => { setEditing(null); setForm(blank); setFormError(""); setOpen(true); };
  const openEdit = (row: Tenant) => { setEditing(row); setForm({ ...blank, name: row.name, slug: row.slug, status: row.status, createAdmin: false }); setFormError(""); setOpen(true); };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim() || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug)) { setFormError(t("validationRequired")); return; }
    if (!editing && form.createAdmin && (!form.adminName.trim() || !/^\S+@\S+\.\S+$/.test(form.adminEmail) || form.adminPassword.length < 8)) { setFormError(t("validationRequired")); return; }
    setSaving(true); setFormError("");
    try {
      if (editing) {
        await api(`/api/tenants/${editing.id}`, { method: "PATCH", body: { name: form.name, slug: form.slug, status: form.status } });
        show(t("tenantUpdated"));
      } else {
        const tenant = await api<Tenant>("/api/tenants", { method: "POST", body: { name: form.name, slug: form.slug, status: form.status } });
        if (form.createAdmin) {
          try {
            await api("/api/users", { method: "POST", body: { name: form.adminName, email: form.adminEmail, password: form.adminPassword, role: "TENANT_ADMIN", tenantId: tenant.id, active: true } });
          } catch (reason) {
            throw new Error(`${t("tenantCreated")}. ${errorText(reason)}`);
          }
        }
        show(form.createAdmin ? t("tenantAdminCreated") : t("tenantCreated"));
      }
      setOpen(false); tenants.reload(); users.reload();
    } catch (reason) { setFormError(errorText(reason)); tenants.reload(); }
    finally { setSaving(false); }
  };
  const toggle = async (row: Tenant) => {
    try { await api(`/api/tenants/${row.id}`, { method: "PATCH", body: { status: row.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" } }); show(t("tenantStatusChanged")); tenants.reload(); }
    catch (reason) { show(errorText(reason), "error"); }
  };

  return <>
    <PageHeader title={t("adminTitle")} subtitle={t("adminSubtitle")} actions={<CreateButton onClick={openCreate}>{t("newTenant")}</CreateButton>} />
    <div className="stats-grid">
      <StatCard label={t("totalTenants")} value={tenants.data?.length ?? "—"} icon={<Building2 size={17} />} />
      <StatCard label={t("activeTenants")} value={tenants.data ? activeTenants : "—"} hint={t("status_ACTIVE")} icon={<UserCheck size={17} />} tone="indigo" />
      <StatCard label={t("totalUsers")} value={users.data?.length ?? "—"} icon={<Users size={17} />} tone="amber" />
      <StatCard label={t("activeUsers")} value={users.data ? activeUsers : "—"} hint={t("enabled")} icon={<UserCheck size={17} />} />
    </div>
    <Panel title={t("tenantStats")}>
      <Toolbar><SearchInput value={search} onChange={setSearch} placeholder={`${t("tenantName")} / ${t("tenantSlug")}`} /><span className="toolbar-spacer" /><span className="tag">{filtered?.length ?? 0} {t("navTenants")}</span></Toolbar>
      <DataTable data={filtered} loading={tenants.loading} error={tenants.error ?? users.error} onRetry={tenants.reload} rowKey={(row) => row.id} columns={[
        { key: "name", header: t("tenantName"), render: (row) => <div style={{ display: "flex", alignItems: "center", gap: 10 }}><span className="recent-icon"><Building2 size={16} /></span><div><span className="cell-title">{row.name}</span><span className="cell-subtitle mono">{row.id.slice(0, 8)}</span></div></div> },
        { key: "slug", header: t("tenantSlug"), render: (row) => <span className="tag mono">{row.slug}</span> },
        { key: "users", header: t("userCount"), className: "numeric", render: (row) => <strong>{users.data?.filter((user) => user.tenantId === row.id).length ?? 0}</strong> },
        { key: "admins", header: t("adminUserCount"), className: "numeric", render: (row) => users.data?.filter((user) => user.tenantId === row.id && user.role === "TENANT_ADMIN").length ?? 0 },
        { key: "status", header: t("status"), render: (row) => <StatusBadge status={row.status} /> },
        { key: "created", header: t("createdAt"), render: (row) => formatDate(row.createdAt) },
        { key: "actions", header: t("actions"), className: "cell-actions", render: (row) => <><Button variant="ghost" size="sm" onClick={() => openEdit(row)}><Pencil size={14} />{t("edit")}</Button><Button variant="ghost" size="sm" onClick={() => toggle(row)}><Power size={14} />{row.status === "ACTIVE" ? t("disable") : t("enable")}</Button></> },
      ]} />
    </Panel>
    <Modal open={open} onClose={() => setOpen(false)} title={editing ? t("editTenant") : t("newTenant")} size="lg" footer={<><Button variant="secondary" onClick={() => setOpen(false)}>{t("cancel")}</Button><Button loading={saving} onClick={save}>{t("save")}</Button></>}>
      <form onSubmit={save} className="form-stack"><FormGrid>
        <Field label={t("tenantName")} required><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label={t("tenantSlug")} required hint={t("slugHint")}><input className="input mono" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase() })} placeholder="acme-trading" /></Field>
        <Field label={t("status")} required><select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as "ACTIVE" | "SUSPENDED" })}><option value="ACTIVE">{t("status_ACTIVE")}</option><option value="SUSPENDED">{t("status_SUSPENDED")}</option></select></Field>
      </FormGrid>{!editing && <><label className="checkbox-row"><input type="checkbox" checked={form.createAdmin} onChange={(e) => setForm({ ...form, createAdmin: e.target.checked })} />{t("createAdminNow")}</label>{form.createAdmin && <div className="shipping-card"><h3>{t("adminAccount")}</h3><FormGrid>
        <Field label={t("userName")} required><input className="input" value={form.adminName} onChange={(e) => setForm({ ...form, adminName: e.target.value })} /></Field>
        <Field label={t("email")} required><input className="input" type="email" value={form.adminEmail} onChange={(e) => setForm({ ...form, adminEmail: e.target.value })} /></Field>
        <Field label={t("password")} required hint={t("validationPassword")} className="field-span-2"><input className="input" type="password" autoComplete="new-password" value={form.adminPassword} onChange={(e) => setForm({ ...form, adminPassword: e.target.value })} /></Field>
      </FormGrid></div>}</>}{formError && <div className="form-error">{formError}</div>}</form>
    </Modal>
  </>;
}
