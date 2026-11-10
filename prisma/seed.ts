import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const strictSecrets = process.env.REQUIRE_STRONG_SECRETS === "true";
const forceReset = process.env.FORCE_SEED_RESET === "true";
const superPassword = process.env.SUPER_ADMIN_PASSWORD ?? "ChangeMe123!";
const demoPassword = process.env.DEMO_ADMIN_PASSWORD ?? "Demo123!";

if (strictSecrets && (superPassword === "ChangeMe123!" || demoPassword === "Demo123!")) {
  throw new Error("Default seed passwords are forbidden when REQUIRE_STRONG_SECRETS=true.");
}

async function main() {
  const tenant = await prisma.tenant.upsert({
    where: { slug: "demo" },
    update: { name: "Demo Trading Company" },
    create: { name: "Demo Trading Company", slug: "demo", status: "ACTIVE" },
  });

  const migratedMain = await prisma.warehouse.findUnique({
    where: { tenantId_code: { tenantId: tenant.id, code: "MAIN" } },
  });
  const existingNg01 = await prisma.warehouse.findUnique({
    where: { tenantId_code: { tenantId: tenant.id, code: "NG-01" } },
  });
  if (migratedMain && !existingNg01) {
    await prisma.warehouse.update({
      where: { id: migratedMain.id },
      data: {
        code: "NG-01",
        ...(migratedMain.name === "Default warehouse" ? { name: "尼日利亚销售点 1" } : {}),
        ...(migratedMain.address === "Default warehouse" ? { address: "尼日利亚（详细地址待维护）" } : {}),
      },
    });
  } else if (existingNg01) {
    await prisma.warehouse.update({
      where: { id: existingNg01.id },
      data: {
        ...(existingNg01.name === "Default warehouse" ? { name: "尼日利亚销售点 1" } : {}),
        ...(existingNg01.address === "Default warehouse" ? { address: "尼日利亚（详细地址待维护）" } : {}),
      },
    });
  }

  const demoWarehouses = [
    { code: "NG-01", name: "尼日利亚销售点 1" },
    { code: "NG-02", name: "尼日利亚销售点 2" },
    { code: "NG-03", name: "尼日利亚销售点 3" },
    { code: "NG-04", name: "尼日利亚销售点 4" },
  ];
  for (const warehouse of demoWarehouses) {
    await prisma.warehouse.upsert({
      where: { tenantId_code: { tenantId: tenant.id, code: warehouse.code } },
      update: {},
      create: {
        ...warehouse,
        tenantId: tenant.id,
        address: "尼日利亚（详细地址待维护）",
        country: "Nigeria",
        active: true,
      },
    });
  }

  const [superHash, demoHash] = await Promise.all([
    bcrypt.hash(superPassword, 12),
    bcrypt.hash(demoPassword, 12),
  ]);

  await prisma.user.upsert({
    where: { email: (process.env.SUPER_ADMIN_EMAIL ?? "admin@northstar.local").toLowerCase() },
    update: {
      name: "Platform Administrator",
      role: Role.SUPER_ADMIN,
      tenantId: null,
      ...(forceReset ? { active: true, passwordHash: superHash } : {}),
    },
    create: {
      email: (process.env.SUPER_ADMIN_EMAIL ?? "admin@northstar.local").toLowerCase(),
      name: "Platform Administrator",
      role: Role.SUPER_ADMIN,
      tenantId: null,
      active: true,
      passwordHash: superHash,
    },
  });

  const demoUsers: Array<{ email: string; name: string; role: Role }> = [
    { email: "admin@demo.com", name: "Demo Tenant Admin", role: Role.TENANT_ADMIN },
    { email: "sales@demo.com", name: "Demo Sales", role: Role.SALES },
    { email: "warehouse@demo.com", name: "Demo Warehouse", role: Role.WAREHOUSE },
    { email: "finance@demo.com", name: "Demo Finance", role: Role.FINANCE },
    { email: "manager@demo.com", name: "Demo Manager", role: Role.MANAGER },
  ];

  for (const user of demoUsers) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: {
        ...user,
        tenantId: tenant.id,
        ...(forceReset ? { active: true, passwordHash: demoHash } : {}),
      },
      create: { ...user, tenantId: tenant.id, passwordHash: demoHash },
    });
  }
}

main()
  .then(async () => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
