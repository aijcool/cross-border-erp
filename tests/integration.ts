import assert from "node:assert/strict";

const baseUrl = process.env.TEST_BASE_URL ?? "http://127.0.0.1:3000";
const today = new Date().toISOString().slice(0, 10);
const suffix = Date.now().toString(36);

type ApiResult<T = any> = { status: number; data?: T; error?: { code: string; message: string } };

class TestClient {
  private cookie = "";

  async request<T = any>(method: string, path: string, body?: unknown, expected = 200): Promise<T> {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(this.cookie ? { Cookie: this.cookie } : {}),
        "Accept-Language": "zh",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const setCookie = response.headers.get("set-cookie");
    if (setCookie) this.cookie = setCookie.split(";")[0];
    const payload = await response.json() as ApiResult<T>;
    assert.equal(response.status, expected, `${method} ${path}: ${JSON.stringify(payload)}`);
    if (expected >= 400) return payload as T;
    return payload.data as T;
  }

  login(email: string, password: string) {
    return this.request("POST", "/api/auth/login", { email, password, locale: "zh" });
  }
}

const admin = new TestClient();
await admin.login("admin@demo.com", process.env.DEMO_ADMIN_PASSWORD ?? "Demo123!");

const product = await admin.request("POST", "/api/products", {
  code: `SKU-${suffix}`,
  name: `Integration Test Product ${suffix}`,
  spec: "20L",
  packaging: "Carton",
  color: "Teal",
  unit: "piece",
}, 201);
const customer = await admin.request("POST", "/api/customers", {
  name: `Integration Customer ${suffix}`,
  contact: "Ada Lovelace",
  phone: "+2348000000000",
  address: "12 Marina Road, Lagos",
  country: "Nigeria",
  creditLimit: "1000000",
  creditDays: 30,
}, 201);
const existingRates = await admin.request<any[]>("GET", "/api/exchange-rates");
const revision = existingRates.filter((rate) => rate.effectiveDate.slice(0, 10) === today).reduce((max, rate) => Math.max(max, rate.revision), 0) + 1;
await admin.request("POST", "/api/exchange-rates", { effectiveDate: today, revision, rateNgnToCny: "0.005" }, 201);
await admin.request("POST", "/api/purchases", {
  supplier: "Integration Supplier",
  receiptDate: today,
  lines: [{ skuId: product.id, quantity: "100", unitCostCny: "12" }],
}, 201);

const sales = new TestClient();
await sales.login("sales@demo.com", process.env.DEMO_ADMIN_PASSWORD ?? "Demo123!");
await sales.request("POST", "/api/products", {
  code: `DENIED-${suffix}`, name: "Denied", spec: "-", packaging: "-", color: "-", unit: "piece",
}, 403);

const order1 = await admin.request("POST", "/api/sales-orders", {
  customerId: customer.id,
  orderDate: today,
  lines: [{ skuId: product.id, quantity: "20", unitPriceNgn: "10000" }],
}, 201);
const order2 = await admin.request("POST", "/api/sales-orders", {
  customerId: customer.id,
  orderDate: today,
  lines: [{ skuId: product.id, quantity: "10", unitPriceNgn: "8000" }],
}, 201);
assert.equal(Number(order1.revenueCny), 1000);
assert.equal(Number(order1.estimatedCostCny), 240);
assert.equal(Number(order1.estimatedProfitCny), 760);

const receipt1 = await admin.request("POST", "/api/receipts", {
  customerId: customer.id, receiptDate: today, amountNgn: "150000",
}, 201);
await admin.request("POST", `/api/receipts/${receipt1.id}/allocations`, {
  allocations: [{ salesOrderId: order1.id, amountNgn: "200000.01" }],
}, 422);
const allocated1 = await admin.request("POST", `/api/receipts/${receipt1.id}/allocations`, {
  allocations: [
    { salesOrderId: order1.id, amountNgn: "100000" },
    { salesOrderId: order2.id, amountNgn: "50000" },
  ],
}, 201);
assert.equal(Number(allocated1.allocatedAmountNgn), 150000);
assert.equal(allocated1.allocations.length, 2);

await admin.request("POST", "/api/shipments", {
  salesOrderId: order1.id,
  lines: [{ salesOrderLineId: order1.lines[0].id, quantity: "15" }],
}, 422);
await admin.request("POST", "/api/shipments", {
  salesOrderId: order1.id,
  lines: [{ salesOrderLineId: order1.lines[0].id, quantity: "10" }],
}, 201);

const receipt2 = await admin.request("POST", "/api/receipts", {
  customerId: customer.id, receiptDate: today, amountNgn: "130000",
}, 201);
await admin.request("POST", `/api/receipts/${receipt2.id}/allocations`, {
  allocations: [
    { salesOrderId: order1.id, amountNgn: "100000" },
    { salesOrderId: order2.id, amountNgn: "30000" },
  ],
}, 201);
const finalShipment1 = await admin.request("POST", "/api/shipments", {
  salesOrderId: order1.id,
  lines: [{ salesOrderLineId: order1.lines[0].id, quantity: "10" }],
}, 201);
await admin.request("POST", "/api/shipments", {
  salesOrderId: order2.id,
  lines: [{ salesOrderLineId: order2.lines[0].id, quantity: "10" }],
}, 201);
assert.equal(finalShipment1.status, "SHIPPED");

const inventory = await admin.request<any[]>("GET", "/api/inventory");
const balance = inventory.find((item) => item.id === product.id);
assert.equal(Number(balance.stockQuantity), 70);
assert.equal(balance.inventoryEntries.length, 4);
const approvals = await admin.request<any[]>("GET", "/api/approvals");
assert.ok(approvals.filter((item) => item.documentId === order1.id).length === 3);

const platform = new TestClient();
await platform.login(process.env.SUPER_ADMIN_EMAIL ?? "admin@northstar.local", process.env.SUPER_ADMIN_PASSWORD ?? "ChangeMe123!");
const secondTenant = await platform.request("POST", "/api/tenants", {
  name: `Isolation Tenant ${suffix}`, slug: `isolation-${suffix}`,
}, 201);
const secondAdminEmail = `admin-${suffix}@isolation.test`;
await platform.request("POST", "/api/users", {
  email: secondAdminEmail,
  password: "Isolation123!",
  name: "Isolation Admin",
  role: "TENANT_ADMIN",
  tenantId: secondTenant.id,
}, 201);
const isolated = new TestClient();
await isolated.login(secondAdminEmail, "Isolation123!");
const isolatedProducts = await isolated.request<any[]>("GET", "/api/products");
assert.equal(isolatedProducts.length, 0);
await isolated.request("GET", `/api/sales-orders/${order1.id}`, undefined, 404);
await isolated.request("GET", "/api/tenants", undefined, 403);

console.log(JSON.stringify({
  status: "ok",
  verified: [
    "RBAC write protection",
    "purchase and moving average inventory",
    "sales CNY conversion and profit snapshots",
    "one receipt to many orders and many receipts to one order",
    "over-allocation rejection",
    "payment-ratio shipment control",
    "three-stage approval logs",
    "cross-tenant read and platform authorization isolation",
  ],
  inventoryBalance: balance.stockQuantity,
  orderNumbers: [order1.number, order2.number],
}, null, 2));
