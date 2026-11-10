export type Role = "SUPER_ADMIN" | "TENANT_ADMIN" | "SALES" | "WAREHOUSE" | "FINANCE" | "MANAGER";
export type Status = "ACTIVE" | "SUSPENDED" | "APPROVED" | "PARTIALLY_SHIPPED" | "SHIPPED" | "OPEN" | "PARTIALLY_ALLOCATED" | "FULLY_ALLOCATED" | "AUTO_APPROVED";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  tenantId: string | null;
  active?: boolean;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  status: "ACTIVE" | "SUSPENDED";
  createdAt: string;
  updatedAt: string;
}

export interface ManagedUser {
  id: string;
  tenantId: string | null;
  email: string;
  name: string;
  role: Role;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Warehouse {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  address: string;
  country: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  warehouseStocks?: WarehouseStock[];
}

export interface WarehouseStock {
  id: string;
  tenantId: string;
  warehouseId: string;
  skuId: string;
  stockQuantity: string;
  movingAverageCostCny: string;
  createdAt: string;
  updatedAt: string;
  warehouse?: Warehouse;
}

export interface Product {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  spec: string;
  packaging: string;
  color: string;
  unit: string;
  stockQuantity: string;
  movingAverageCostCny: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  tenantId: string;
  name: string;
  contact: string;
  phone: string;
  address: string;
  country: string;
  creditLimit: string;
  creditDays: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ExchangeRate {
  id: string;
  tenantId: string;
  effectiveDate: string;
  revision: number;
  rateNgnToCny: string;
  createdAt: string;
}

export interface SkuSummary {
  id: string;
  code: string;
  name: string;
  unit: string;
}

export interface PurchaseLine {
  id: string;
  skuId: string;
  quantity: string;
  unitCostCny: string;
  lineTotalCny: string;
  sku: SkuSummary;
}

export interface Purchase {
  id: string;
  tenantId: string;
  warehouseId: string;
  warehouse: Warehouse;
  number: string;
  supplier: string;
  receiptDate: string;
  status: Status;
  totalQuantity: string;
  totalAmountCny: string;
  createdAt: string;
  lines: PurchaseLine[];
}

export interface SalesOrderLine {
  id: string;
  skuId: string;
  quantity: string;
  shippedQuantity: string;
  unitPriceNgn: string;
  lineAmountNgn: string;
  costSnapshotCny: string;
  estimatedCostCny: string;
  revenueCny: string;
  estimatedProfitCny: string;
  sku: SkuSummary;
}

export interface Allocation {
  id: string;
  receiptId: string;
  salesOrderId: string;
  amountNgn: string;
  amountCnyAtReceipt: string;
  amountCnyAtOrder: string;
  exchangeGainLossCny: string;
  createdAt: string;
  salesOrder?: { id: string; number: string };
}

export interface SalesOrder {
  id: string;
  number: string;
  customerId: string;
  orderDate: string;
  status: Status;
  orderRateNgnToCny: string;
  totalAmountNgn: string;
  allocatedAmountNgn: string;
  revenueCny: string;
  estimatedCostCny: string;
  estimatedProfitCny: string;
  createdAt: string;
  customer: Customer;
  exchangeRate: ExchangeRate;
  lines: SalesOrderLine[];
  allocations: Allocation[];
}

export interface Receipt {
  id: string;
  number: string;
  customerId: string;
  receiptDate: string;
  receiptRateNgnToCny: string;
  amountNgn: string;
  allocatedAmountNgn: string;
  status: Status;
  createdAt: string;
  customer: Customer;
  exchangeRate: ExchangeRate;
  allocations: Allocation[];
}

export interface ShipmentLine {
  id: string;
  salesOrderLineId: string;
  skuId: string;
  quantity: string;
  unitPriceNgn: string;
  amountNgn: string;
  unitCostCny: string;
  actualCostCny: string;
  actualRevenueCny: string;
  actualProfitCny: string;
  sku: SkuSummary;
}

export interface Shipment {
  id: string;
  tenantId: string;
  warehouseId: string;
  warehouse: Warehouse;
  number: string;
  salesOrderId: string;
  shipmentDate: string;
  status: Status;
  manualOverride: boolean;
  overrideReason: string | null;
  customerName: string;
  customerContact: string;
  customerPhone: string;
  customerAddress: string;
  customerCountry: string;
  totalAmountNgn: string;
  actualRevenueCny: string;
  actualCostCny: string;
  actualProfitCny: string;
  createdAt: string;
  salesOrder: { id: string; number: string; customerId: string };
  lines: ShipmentLine[];
}

export interface InventoryMovement {
  id: string;
  tenantId: string;
  warehouseId: string;
  warehouse: Warehouse;
  skuId: string;
  type: "PURCHASE_IN" | "SHIPMENT_OUT";
  quantity: string;
  unitCostCny: string;
  balanceQuantity: string;
  referenceType: "PURCHASE" | "SALES_ORDER" | "SHIPMENT";
  referenceId: string;
  occurredAt: string;
  createdAt: string;
}

export interface InventoryProduct extends Product {
  warehouseStocks: WarehouseStock[];
  inventoryEntries: InventoryMovement[];
}

export interface ProductWarehouseStock {
  warehouse: Warehouse;
  stockQuantity: string;
  movingAverageCostCny: string;
  stockValueCny: string;
}

export interface ProductInventoryData {
  product: Product;
  warehouses: ProductWarehouseStock[];
  movements: InventoryMovement[];
}

export interface ApprovalLog {
  id: string;
  documentType: "PURCHASE" | "SALES_ORDER" | "SHIPMENT";
  documentId: string;
  documentNo: string;
  stage: "SUPERVISOR" | "FINANCE" | "GENERAL_MANAGER";
  sequence: number;
  status: "AUTO_APPROVED";
  actorRole: Role;
  createdAt: string;
}

export interface DashboardData {
  counts: { salesOrders: number; receipts: number; shipments: number; skus: number; customers: number };
  sales: { totalNgn: string; outstandingNgn: string; estimatedRevenueCny: string; estimatedProfitCny: string };
  receipts: { totalNgn: string; unallocatedNgn: string; exchangeGainLossCny: string };
  purchases: { totalCny: string };
  shipments: { actualRevenueCny: string; actualProfitCny: string };
  inventory: { valueCny: string };
}
