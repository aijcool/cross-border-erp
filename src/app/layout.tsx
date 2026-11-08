import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Northstar ERP", template: "%s · Northstar ERP" },
  description: "Multi-tenant cross-border ERP for orders, inventory and finance",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="zh"><body>{children}</body></html>;
}
