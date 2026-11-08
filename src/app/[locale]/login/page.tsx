"use client";

import { useState, type FormEvent } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Box, CheckCircle2, Globe2, Languages, LockKeyhole, ShieldCheck, TrendingUp } from "lucide-react";
import { api, errorText } from "@/components/api";
import { Button, Field } from "@/components/ui";
import type { SessionUser } from "@/components/types";
import { useI18n } from "@/i18n/context";

export default function LoginPage() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const params = useParams<{ locale: string }>();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const showDemoAccounts = process.env.NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS !== "false";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (!email || !password) { setError(t("validationRequired")); return; }
    if (!/^\S+@\S+\.\S+$/.test(email)) { setError(t("validationEmail")); return; }
    setLoading(true);
    try {
      const result = await api<{ user: SessionUser }>("/api/auth/login", { method: "POST", body: { email, password, locale } });
      const fallback = `/${locale}/${result.user.role === "SUPER_ADMIN" ? "admin" : "dashboard"}`;
      const requested = searchParams.get("next");
      const destination = requested?.startsWith(`/${locale}/`) && !requested.includes("/login") ? requested : fallback;
      window.location.assign(destination);
    } catch (reason) {
      setError(errorText(reason));
      setLoading(false);
    }
  };

  const fill = (type: "tenant" | "platform") => {
    setEmail(type === "tenant" ? "admin@demo.com" : "admin@northstar.local");
    setPassword(type === "tenant" ? "Demo123!" : "ChangeMe123!");
    setError("");
  };
  const switchLanguage = () => router.replace(`/${params.locale === "zh" ? "en" : "zh"}/login`);

  return <main className="login-page">
    <section className="login-visual">
      <div className="login-brand"><span className="login-brand-mark"><Globe2 size={24} /></span><div><strong>{t("brand")}</strong><span>{t("brandEnglish")}</span></div></div>
      <div className="login-visual-copy"><span className="eyebrow"><span />{t("brandTagline")}</span><h1>{t("loginFeatureOrders")}</h1><p>{t("loginSubtitle")}</p></div>
      <div className="trade-illustration" aria-hidden="true">
        <svg viewBox="0 0 640 320" fill="none">
          <defs><linearGradient id="route" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#2dd4bf" /><stop offset="1" stopColor="#818cf8" /></linearGradient><linearGradient id="panel" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#ffffff" stopOpacity=".13" /><stop offset="1" stopColor="#ffffff" stopOpacity=".035" /></linearGradient></defs>
          <path d="M54 210C142 52 329 286 578 86" stroke="url(#route)" strokeWidth="2" strokeDasharray="7 9" />
          <path d="M55 210C198 264 345 108 578 86" stroke="white" strokeOpacity=".08" />
          <circle cx="55" cy="210" r="9" fill="#2dd4bf" /><circle cx="55" cy="210" r="17" stroke="#2dd4bf" strokeOpacity=".25" />
          <circle cx="578" cy="86" r="9" fill="#818cf8" /><circle cx="578" cy="86" r="17" stroke="#818cf8" strokeOpacity=".3" />
          <circle cx="317" cy="164" r="6" fill="#fff" /><circle cx="317" cy="164" r="13" stroke="white" strokeOpacity=".2" />
          <rect x="109" y="90" width="178" height="102" rx="14" fill="url(#panel)" stroke="white" strokeOpacity=".12" />
          <rect x="129" y="112" width="57" height="7" rx="3.5" fill="white" fillOpacity=".24" /><rect x="129" y="132" width="127" height="12" rx="6" fill="white" fillOpacity=".8" /><rect x="129" y="158" width="88" height="7" rx="3.5" fill="#2dd4bf" fillOpacity=".65" />
          <rect x="363" y="171" width="192" height="106" rx="14" fill="url(#panel)" stroke="white" strokeOpacity=".12" />
          <path d="M387 244L415 221L441 231L473 196L503 208L532 188" stroke="url(#route)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M387 244L415 221L441 231L473 196L503 208L532 188V255H387Z" fill="url(#route)" fillOpacity=".08" />
        </svg>
        <div className="floating-chip chip-one"><Box size={16} /><span>{t("loginFeatureInventory")}</span></div>
        <div className="floating-chip chip-two"><TrendingUp size={16} /><span>{t("loginFeatureFx")}</span></div>
      </div>
      <div className="login-trust"><ShieldCheck size={16} /><span>{t("secureSession")}</span><span className="trust-divider" /><span>NGN · CNY</span></div>
    </section>
    <section className="login-form-side">
      <button className="login-language" onClick={switchLanguage}><Languages size={16} />{locale === "zh" ? "English" : "简体中文"}</button>
      <div className="login-form-wrap">
        <div className="login-mobile-brand"><span className="login-brand-mark"><Globe2 size={22} /></span><strong>{t("brand")}</strong></div>
        <div className="login-heading"><span className="login-lock"><LockKeyhole size={20} /></span><h2>{t("loginTitle")}</h2><p>{t("loginSubtitle")}</p></div>
        {searchParams.get("next") && <div className="login-notice"><CheckCircle2 size={16} />{t("loginRequired")}</div>}
        <form onSubmit={submit} className="login-form">
          <Field label={t("email")} required><input className="input" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder={t("emailPlaceholder")} /></Field>
          <Field label={t("password")} required><input className="input" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder={t("passwordPlaceholder")} /></Field>
          {error && <div className="form-error" role="alert">{error}</div>}
          <Button type="submit" loading={loading} className="login-submit">{loading ? t("signingIn") : t("login")}{!loading && <ArrowRight size={17} />}</Button>
        </form>
        {showDemoAccounts && <div className="demo-section"><div className="demo-label"><span>{t("demoAccounts")}</span></div><div className="demo-buttons"><button onClick={() => fill("tenant")}><span className="demo-avatar">T</span><span><strong>{t("demoTenantAdmin")}</strong><small>admin@demo.com</small></span></button><button onClick={() => fill("platform")}><span className="demo-avatar indigo">P</span><span><strong>{t("demoPlatformAdmin")}</strong><small>admin@northstar.local</small></span></button></div><p className="demo-password">{t("demoPasswordHint")}</p></div>}
      </div>
      <div className="login-copyright">© {new Date().getFullYear()} {t("brandEnglish")}</div>
    </section>
  </main>;
}
