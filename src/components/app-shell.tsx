"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { ArrowLeftRight, BadgeDollarSign, Boxes, Building2, CheckCircle2, ChevronLeft, ClipboardCheck, FileInput, Gauge, GraduationCap, Languages, LogOut, Menu, PackageSearch, PanelLeftClose, ReceiptText, ShieldCheck, ShoppingCart, Truck, Users, UsersRound, Warehouse, X, type LucideIcon } from "lucide-react";
import { useI18n } from "@/i18n/context";
import type { MessageKey } from "@/i18n/zh";
import { api, useApi } from "./api";
import { can, pageRoles, type TenantPage } from "./rbac";
import type { Role, SessionUser } from "./types";
import { ErrorState, IconButton, LoadingBlock } from "./ui";

interface NavItem { page: TenantPage | "admin" | "admin-users" | "admin-docs"; label: MessageKey; icon: LucideIcon; group: MessageKey; roles: Role[] }
const allTenant: Role[] = ["TENANT_ADMIN", "SALES", "WAREHOUSE", "FINANCE", "MANAGER"];
const navigation: NavItem[] = [
  { page: "dashboard", label: "navDashboard", icon: Gauge, group: "navOverview", roles: allTenant },
  { page: "sales-orders", label: "navSalesOrders", icon: ShoppingCart, group: "navOperations", roles: pageRoles["sales-orders"] },
  { page: "customers", label: "navCustomers", icon: UsersRound, group: "navOperations", roles: pageRoles.customers },
  { page: "products", label: "navProducts", icon: Boxes, group: "navOperations", roles: pageRoles.products },
  { page: "warehouses", label: "navWarehouses", icon: Warehouse, group: "navOperations", roles: pageRoles.warehouses },
  { page: "purchases", label: "navPurchases", icon: FileInput, group: "navOperations", roles: pageRoles.purchases },
  { page: "inventory", label: "navInventory", icon: PackageSearch, group: "navOperations", roles: pageRoles.inventory },
  { page: "shipments", label: "navShipments", icon: Truck, group: "navOperations", roles: pageRoles.shipments },
  { page: "receipts", label: "navReceipts", icon: ReceiptText, group: "navFinance", roles: pageRoles.receipts },
  { page: "exchange-rates", label: "navExchangeRates", icon: ArrowLeftRight, group: "navFinance", roles: pageRoles["exchange-rates"] },
  { page: "approvals", label: "navApprovals", icon: ClipboardCheck, group: "navFinance", roles: pageRoles.approvals },
  { page: "users", label: "navUsers", icon: ShieldCheck, group: "navSystem", roles: pageRoles.users },
  { page: "docs", label: "navDocs", icon: GraduationCap, group: "navSystem", roles: allTenant },
];
const adminNavigation: NavItem[] = [
  { page: "admin", label: "navTenants", icon: Building2, group: "navSystem", roles: ["SUPER_ADMIN"] },
  { page: "admin-users", label: "navUsers", icon: Users, group: "navSystem", roles: ["SUPER_ADMIN"] },
  { page: "admin-docs", label: "navDocs", icon: GraduationCap, group: "navSystem", roles: ["SUPER_ADMIN"] },
];

const SessionContext = createContext<SessionUser | null>(null);

export function useSession() {
  const user = useContext(SessionContext);
  if (!user) throw new Error("useSession must be used inside AppShell");
  return user;
}

export function AppShell({ children, platform = false }: { children: ReactNode; platform?: boolean }) {
  const { t, locale } = useI18n();
  const params = useParams<{ locale: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const { data, loading, error } = useApi<{ user: SessionUser }>("/api/auth/me");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const user = data?.user;
  const items = platform ? adminNavigation : navigation.filter((item) => user && can(user.role, item.roles));

  const activePage = useMemo(() => {
    const segment = pathname.split("/").filter(Boolean)[1];
    if (platform) return pathname.endsWith("/users") ? "admin-users" : pathname.endsWith("/docs") ? "admin-docs" : "admin";
    return segment as TenantPage;
  }, [pathname, platform]);
  const activeItem = [...navigation, ...adminNavigation].find((item) => item.page === activePage);
  const routeAllowed = user ? platform ? user.role === "SUPER_ADMIN" : user.role !== "SUPER_ADMIN" && can(user.role, pageRoles[activePage as TenantPage] ?? []) : false;

  useEffect(() => { setMobileOpen(false); }, [pathname]);
  useEffect(() => {
    if (!user) return;
    if (platform && user.role !== "SUPER_ADMIN") router.replace(`/${params.locale}/dashboard`);
    if (!platform && user.role === "SUPER_ADMIN") router.replace(`/${params.locale}/admin`);
  }, [user, platform, params.locale, router]);

  const switchLanguage = () => {
    const next = locale === "zh" ? "en" : "zh";
    document.cookie = `locale=${next}; path=/; samesite=lax`;
    router.replace(pathname.replace(/^\/(zh|en)/, `/${next}`));
  };
  const logout = async () => {
    setLoggingOut(true);
    try { await api("/api/auth/logout", { method: "POST" }); router.replace(`/${locale}/login`); router.refresh(); }
    finally { setLoggingOut(false); }
  };

  if (loading) return <div className="shell-loading"><Brand compact /><LoadingBlock /></div>;
  if (error) return <div className="shell-loading"><Brand compact /><ErrorState error={error} /></div>;
  if (!user) return null;

  return <SessionContext.Provider value={user}><div className={`app-shell ${collapsed ? "sidebar-collapsed" : ""}`}>
    {mobileOpen && <button className="sidebar-overlay" aria-label={t("closeMenu")} onClick={() => setMobileOpen(false)} />}
    <aside className={`sidebar ${mobileOpen ? "mobile-open" : ""}`}>
      <div className="sidebar-brand"><Brand compact={collapsed} /><IconButton label={t("closeMenu")} className="mobile-close" onClick={() => setMobileOpen(false)}><X size={18} /></IconButton></div>
      <div className="workspace-label">{platform ? t("platformWorkspace") : t("tenantWorkspace")}</div>
      <nav className="sidebar-nav" aria-label={platform ? t("platformWorkspace") : t("tenantWorkspace")}>
        {Array.from(new Set(items.map((item) => item.group))).map((group) => <div className="nav-group" key={group}>
          <span className="nav-group-label">{t(group)}</span>
          {items.filter((item) => item.group === group).map((item) => {
            const href = item.page === "admin" ? `/${locale}/admin` : item.page === "admin-users" ? `/${locale}/admin/users` : item.page === "admin-docs" ? `/${locale}/admin/docs` : `/${locale}/${item.page}`;
            const active = activePage === item.page;
            const Icon = item.icon;
            return <Link href={href} key={item.page} className={`nav-item ${active ? "active" : ""}`} title={collapsed ? t(item.label) : undefined}><Icon size={18} strokeWidth={1.8} /><span>{t(item.label)}</span>{active && <i />}</Link>;
          })}
        </div>)}
      </nav>
      <div className="sidebar-bottom">
        <button className="language-button" onClick={switchLanguage}><Languages size={17} /><span>{locale === "zh" ? "English" : "简体中文"}</span></button>
        <div className="sidebar-user"><span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span><div><strong>{user.name}</strong><span>{t(`role_${user.role}` as MessageKey)}</span></div><IconButton label={t("logout")} disabled={loggingOut} onClick={logout}><LogOut size={17} /></IconButton></div>
      </div>
    </aside>
    <div className="shell-main">
      <header className="topbar">
        <div className="topbar-left"><IconButton label={t("openMenu")} className="mobile-menu" onClick={() => setMobileOpen(true)}><Menu size={20} /></IconButton><IconButton label={t("collapseMenu")} className="desktop-collapse" onClick={() => setCollapsed((value) => !value)}>{collapsed ? <PanelLeftClose size={19} className="flip" /> : <PanelLeftClose size={19} />}</IconButton><div className="breadcrumb"><span>{platform ? t("platform") : t("tenantWorkspace")}</span><ChevronLeft size={13} className="flip" /><strong>{activeItem ? t(activeItem.label) : ""}</strong></div></div>
        <div className="topbar-right"><span className="environment-pill"><span />{platform ? t("platform") : `${t("tenantId")} · ${user.tenantId?.slice(0, 8)}`}</span><div className="topbar-user"><span className="avatar avatar-small">{user.name.slice(0, 1).toUpperCase()}</span><div><strong>{user.name}</strong><span>{user.email}</span></div></div></div>
      </header>
      <main className="content">{routeAllowed ? children : <div className="panel"><ErrorState error={Object.assign(new Error(t("forbiddenDescription")), { status: 403 })} /></div>}</main>
      <footer className="app-footer"><span>{t("brandEnglish")}</span><span>© {new Date().getFullYear()} · {t("brandTagline")}</span></footer>
    </div>
  </div></SessionContext.Provider>;
}

function Brand({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  return <div className={`brand ${compact ? "brand-compact" : ""}`}><span className="brand-mark"><BadgeDollarSign size={21} /></span><div><strong>{t("brand")}</strong><small>{t("brandEnglish")}</small></div></div>;
}
