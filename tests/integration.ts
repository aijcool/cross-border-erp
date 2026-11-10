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
const initialWarehouses = await admin.request<any[]>("GET", "/api/warehouses");
assert.ok(initialWarehouses.some((warehouse) => warehouse.active));
const mainWarehouse = initialWarehouses.find((warehouse) => warehouse.code === "NG-01")
  ?? initialWarehouses.find((warehouse) => warehouse.code === "MAIN")
  ?? initialWarehouses.find((warehouse) => warehouse.active);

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
const initialPurchase = await admin.request("POST", "/api/purchases", {
  warehouseId: mainWarehouse.id,
  supplier: "Integration Supplier",
  receiptDate: today,
  lines: [{ skuId: product.id, quantity: "100", unitCostCny: "12" }],
}, 201);
assert.equal(initialPurchase.warehouse.id, mainWarehouse.id);

const sales = new TestClient();
await sales.login("sales@demo.com", process.env.DEMO_ADMIN_PASSWORD ?? "Demo123!");
await sales.request("POST", "/api/products", {
  code: `DENIED-${suffix}`, name: "Denied", spec: "-", packaging: "-", color: "-", unit: "piece",
}, 403);
await sales.request("GET", "/api/warehouses");
await sales.request("POST", "/api/warehouses", {
  code: `DENIED-${suffix}`, name: "Denied", address: "Denied",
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
  warehouseId: mainWarehouse.id,
  salesOrderId: order1.id,
  lines: [{ salesOrderLineId: order1.lines[0].id, quantity: "15" }],
}, 422);
await admin.request("POST", "/api/shipments", {
  warehouseId: mainWarehouse.id,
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
  warehouseId: mainWarehouse.id,
  salesOrderId: order1.id,
  lines: [{ salesOrderLineId: order1.lines[0].id, quantity: "10" }],
}, 201);
await admin.request("POST", "/api/shipments", {
  warehouseId: mainWarehouse.id,
  salesOrderId: order2.id,
  lines: [{ salesOrderLineId: order2.lines[0].id, quantity: "10" }],
}, 201);
assert.equal(finalShipment1.status, "SHIPPED");
assert.equal(finalShipment1.warehouse.id, mainWarehouse.id);

const inventory = await admin.request<any[]>("GET", "/api/inventory");
const balance = inventory.find((item) => item.id === product.id);
assert.equal(Number(balance.stockQuantity), 70);
assert.equal(balance.inventoryEntries.length, 4);
assert.ok(balance.inventoryEntries.every((entry: any) => entry.warehouse.id === mainWarehouse.id));
assert.equal(Number(balance.warehouseStocks.find((stock: any) => stock.warehouseId === mainWarehouse.id).stockQuantity), 70);
const approvals = await admin.request<any[]>("GET", "/api/approvals");
assert.ok(approvals.filter((item) => item.documentId === order1.id).length === 3);

const warehouseA = await admin.request("POST", "/api/warehouses", {
  code: `IT-A-${suffix}`, name: "Integration Warehouse A", address: "Integration Address A",
}, 201);
const warehouseB = await admin.request("POST", "/api/warehouses", {
  code: `IT-B-${suffix}`, name: "Integration Warehouse B", address: "Integration Address B", country: "Nigeria",
}, 201);
const multiProduct = await admin.request("POST", "/api/products", {
  code: `MULTI-${suffix}`, name: `Multi Warehouse Product ${suffix}`,
  spec: "10L", packaging: "Carton", color: "Blue", unit: "piece",
}, 201);
await admin.request("POST", "/api/purchases", {
  warehouseId: warehouseA.id,
  supplier: "Warehouse A Supplier",
  receiptDate: today,
  lines: [{ skuId: multiProduct.id, quantity: "10", unitCostCny: "10" }],
}, 201);
await admin.request("POST", "/api/purchases", {
  warehouseId: warehouseB.id,
  supplier: "Warehouse B Supplier",
  receiptDate: today,
  lines: [{ skuId: multiProduct.id, quantity: "20", unitCostCny: "20" }],
}, 201);

const multiInventory = await admin.request<any[]>("GET", `/api/inventory?skuId=${multiProduct.id}`);
const multiBalance = multiInventory[0];
assert.equal(Number(multiBalance.stockQuantity), 30);
assert.equal(Number(multiBalance.movingAverageCostCny).toFixed(6), "16.666667");
assert.equal(multiBalance.warehouseStocks.reduce((sum: number, stock: any) => sum + Number(stock.stockQuantity), 0), 30);
assert.equal(Number(multiBalance.warehouseStocks.find((stock: any) => stock.warehouseId === warehouseA.id).stockQuantity), 10);
assert.equal(Number(multiBalance.warehouseStocks.find((stock: any) => stock.warehouseId === warehouseB.id).stockQuantity), 20);
assert.equal(Number(multiBalance.warehouseStocks.find((stock: any) => stock.warehouseId === warehouseA.id).movingAverageCostCny), 10);
assert.equal(Number(multiBalance.warehouseStocks.find((stock: any) => stock.warehouseId === warehouseB.id).movingAverageCostCny), 20);

const filteredInventory = await admin.request<any[]>("GET", `/api/inventory?skuId=${multiProduct.id}&warehouseId=${warehouseA.id}`);
assert.equal(Number(filteredInventory[0].stockQuantity), 30);
assert.ok(filteredInventory[0].warehouseStocks.every((stock: any) => stock.warehouseId === warehouseA.id));
assert.ok(filteredInventory[0].inventoryEntries.every((entry: any) => entry.warehouseId === warehouseA.id));

const productInventory = await admin.request("GET", `/api/products/${multiProduct.id}/inventory`);
const activeWarehouses = await admin.request<any[]>("GET", "/api/warehouses");
const activeWarehouseIds = activeWarehouses.filter((warehouse) => warehouse.active).map((warehouse) => warehouse.id).sort();
assert.deepEqual(productInventory.warehouses.map((entry: any) => entry.warehouse.id).sort(), activeWarehouseIds);
const zeroWarehouse = productInventory.warehouses.find((entry: any) => entry.warehouse.id === mainWarehouse.id);
assert.equal(Number(zeroWarehouse.stockQuantity), 0);
assert.equal(Number(zeroWarehouse.movingAverageCostCny), 0);
assert.equal(Number(zeroWarehouse.stockValueCny), 0);
assert.equal(Number(productInventory.warehouses.find((entry: any) => entry.warehouse.id === warehouseA.id).stockValueCny), 100);
assert.equal(Number(productInventory.warehouses.find((entry: any) => entry.warehouse.id === warehouseB.id).stockValueCny), 400);
assert.equal(productInventory.movements.length, 2);
assert.ok(productInventory.movements.every((movement: any) => movement.warehouse));

const multiOrder = await admin.request("POST", "/api/sales-orders", {
  customerId: customer.id,
  orderDate: today,
  lines: [{ skuId: multiProduct.id, quantity: "15", unitPriceNgn: "10000" }],
}, 201);
const multiReceipt = await admin.request("POST", "/api/receipts", {
  customerId: customer.id, receiptDate: today, amountNgn: "150000",
}, 201);
await admin.request("POST", `/api/receipts/${multiReceipt.id}/allocations`, {
  allocations: [{ salesOrderId: multiOrder.id, amountNgn: "150000" }],
}, 201);
const insufficient = await admin.request<ApiResult>("POST", "/api/shipments", {
  warehouseId: warehouseA.id,
  salesOrderId: multiOrder.id,
  lines: [{ salesOrderLineId: multiOrder.lines[0].id, quantity: "15" }],
}, 422);
assert.equal(insufficient.error?.code, "INSUFFICIENT_STOCK");
const stockedDeactivation = await admin.request<ApiResult>("PATCH", `/api/warehouses/${warehouseA.id}`, { active: false }, 422);
assert.equal(stockedDeactivation.error?.code, "WAREHOUSE_HAS_STOCK");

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
const isolatedWarehouses = await isolated.request<any[]>("GET", "/api/warehouses");
assert.equal(isolatedWarehouses.length, 1);
assert.equal(isolatedWarehouses[0].code, "MAIN");
const isolatedWarehouse = isolatedWarehouses[0];

await admin.request("POST", "/api/purchases", {
  warehouseId: isolatedWarehouse.id,
  supplier: "Cross Tenant Supplier",
  receiptDate: today,
  lines: [{ skuId: multiProduct.id, quantity: "1", unitCostCny: "10" }],
}, 404);
await admin.request("POST", "/api/shipments", {
  warehouseId: isolatedWarehouse.id,
  salesOrderId: multiOrder.id,
  lines: [{ salesOrderLineId: multiOrder.lines[0].id, quantity: "1" }],
}, 404);
await admin.request("GET", `/api/inventory?warehouseId=${isolatedWarehouse.id}`, undefined, 404);
await isolated.request("GET", `/api/products/${multiProduct.id}/inventory`, undefined, 404);
const lastWarehouseDeactivation = await isolated.request<ApiResult>(
  "PATCH", `/api/warehouses/${isolatedWarehouse.id}`, { active: false }, 422,
);
assert.equal(lastWarehouseDeactivation.error?.code, "LAST_ACTIVE_WAREHOUSE");

console.log(JSON.stringify({
  status: "ok",
  verified: [
    "RBAC write protection and warehouse read access",
    "purchase and moving average inventory by warehouse and globally",
    "sales CNY conversion and profit snapshots",
    "one receipt to many orders and many receipts to one order",
    "over-allocation rejection",
    "payment-ratio shipment control",
    "three-stage approval logs",
    "warehouse stock totals and warehouse-filtered inventory",
    "product inventory includes every active warehouse including zero balances",
    "warehouse-level insufficient stock rejection despite sufficient global stock",
    "cross-tenant warehouse purchase, shipment, inventory and product isolation",
    "non-zero stock and last-active warehouse deactivation protection",
    "cross-tenant read and platform authorization isolation",
  ],
  inventoryBalance: balance.stockQuantity,
  multiWarehouseBalance: multiBalance.stockQuantity,
  orderNumbers: [order1.number, order2.number],
}, null, 2));
