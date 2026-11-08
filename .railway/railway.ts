import { defineRailway, github, preserve, project, service } from "railway/iac";

// This repository manages only its own resources in the environment. Other
// repositories export their own partial name.
// See https://docs.railway.com/infrastructure-as-code#multi-repo-projects
export const partial = "web";

export default defineRailway(() => {
  const web = service("web", {
    source: github("aijcool/cross-border-erp", { branch: "main" }),
    build: {
      builder: "NIXPACKS",
      buildCommand: "npx prisma generate && npm run build",
    },
    start: "npm run start -- --hostname 0.0.0.0",
    healthcheck: "/api/health",
    healthcheckTimeout: 300,
    preDeploy: "npx prisma migrate deploy && npx prisma db seed",
    variables: {
      DATABASE_URL: preserve(),
      SESSION_SECRET: preserve(),
      REQUIRE_STRONG_SECRETS: preserve(),
      SUPER_ADMIN_EMAIL: preserve(),
      SUPER_ADMIN_PASSWORD: preserve(),
      DEMO_ADMIN_PASSWORD: preserve(),
      FORCE_SEED_RESET: preserve(),
      NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS: preserve(),
    },
  });
  return project("cross-border-erp", {
    resources: [web],
  });
});
