-- CreateEnum
CREATE TYPE "public"."TenantStatus" AS ENUM ('ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "public"."Role" AS ENUM ('SUPER_ADMIN', 'TENANT_ADMIN', 'SALES', 'WAREHOUSE', 'FINANCE', 'MANAGER');

-- CreateEnum
CREATE TYPE "public"."DocumentStatus" AS ENUM ('APPROVED', 'PARTIALLY_SHIPPED', 'SHIPPED');

-- CreateEnum
CREATE TYPE "public"."ReceiptStatus" AS ENUM ('OPEN', 'PARTIALLY_ALLOCATED', 'FULLY_ALLOCATED');

-- CreateEnum
CREATE TYPE "public"."InventoryMovementType" AS ENUM ('PURCHASE_IN', 'SHIPMENT_OUT');

-- CreateEnum
CREATE TYPE "public"."ApprovalDocumentType" AS ENUM ('PURCHASE', 'SALES_ORDER', 'SHIPMENT');

-- CreateEnum
CREATE TYPE "public"."ApprovalStage" AS ENUM ('SUPERVISOR', 'FINANCE', 'GENERAL_MANAGER');

-- CreateEnum
CREATE TYPE "public"."ApprovalStatus" AS ENUM ('AUTO_APPROVED');

-- CreateEnum
CREATE TYPE "public"."DocumentKind" AS ENUM ('PURCHASE', 'SALES_ORDER', 'RECEIPT', 'SHIPMENT');

-- CreateTable
CREATE TABLE "public"."Tenant" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "status" "public"."TenantStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Tenant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."User" (
    "id" UUID NOT NULL,
    "tenantId" UUID,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "public"."Role" NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Product" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "spec" TEXT NOT NULL,
    "packaging" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "stockQuantity" DECIMAL(20,6) NOT NULL DEFAULT 0,
    "movingAverageCostCny" DECIMAL(20,6) NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Customer" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "contact" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "creditLimit" DECIMAL(20,2) NOT NULL DEFAULT 0,
    "creditDays" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ExchangeRate" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "effectiveDate" DATE NOT NULL,
    "revision" INTEGER NOT NULL,
    "rateNgnToCny" DECIMAL(20,10) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExchangeRate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."DocumentSequence" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "kind" "public"."DocumentKind" NOT NULL,
    "year" INTEGER NOT NULL,
    "nextValue" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "DocumentSequence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Purchase" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "number" TEXT NOT NULL,
    "supplier" TEXT NOT NULL,
    "receiptDate" DATE NOT NULL,
    "status" "public"."DocumentStatus" NOT NULL DEFAULT 'APPROVED',
    "totalQuantity" DECIMAL(20,6) NOT NULL,
    "totalAmountCny" DECIMAL(20,2) NOT NULL,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Purchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."PurchaseLine" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "purchaseId" UUID NOT NULL,
    "skuId" UUID NOT NULL,
    "quantity" DECIMAL(20,6) NOT NULL,
    "unitCostCny" DECIMAL(20,6) NOT NULL,
    "lineTotalCny" DECIMAL(20,2) NOT NULL,

    CONSTRAINT "PurchaseLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."SalesOrder" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "number" TEXT NOT NULL,
    "customerId" UUID NOT NULL,
    "orderDate" DATE NOT NULL,
    "status" "public"."DocumentStatus" NOT NULL DEFAULT 'APPROVED',
    "exchangeRateId" UUID NOT NULL,
    "orderRateNgnToCny" DECIMAL(20,10) NOT NULL,
    "totalAmountNgn" DECIMAL(20,2) NOT NULL,
    "allocatedAmountNgn" DECIMAL(20,2) NOT NULL DEFAULT 0,
    "revenueCny" DECIMAL(20,2) NOT NULL,
    "estimatedCostCny" DECIMAL(20,2) NOT NULL,
    "estimatedProfitCny" DECIMAL(20,2) NOT NULL,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SalesOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."SalesOrderLine" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "salesOrderId" UUID NOT NULL,
    "skuId" UUID NOT NULL,
    "quantity" DECIMAL(20,6) NOT NULL,
    "shippedQuantity" DECIMAL(20,6) NOT NULL DEFAULT 0,
    "unitPriceNgn" DECIMAL(20,2) NOT NULL,
    "lineAmountNgn" DECIMAL(20,2) NOT NULL,
    "costSnapshotCny" DECIMAL(20,6) NOT NULL,
    "estimatedCostCny" DECIMAL(20,2) NOT NULL,
    "revenueCny" DECIMAL(20,2) NOT NULL,
    "estimatedProfitCny" DECIMAL(20,2) NOT NULL,

    CONSTRAINT "SalesOrderLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Receipt" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "number" TEXT NOT NULL,
    "customerId" UUID NOT NULL,
    "receiptDate" DATE NOT NULL,
    "exchangeRateId" UUID NOT NULL,
    "receiptRateNgnToCny" DECIMAL(20,10) NOT NULL,
    "amountNgn" DECIMAL(20,2) NOT NULL,
    "allocatedAmountNgn" DECIMAL(20,2) NOT NULL DEFAULT 0,
    "status" "public"."ReceiptStatus" NOT NULL DEFAULT 'OPEN',
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Receipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Allocation" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "receiptId" UUID NOT NULL,
    "salesOrderId" UUID NOT NULL,
    "amountNgn" DECIMAL(20,2) NOT NULL,
    "amountCnyAtReceipt" DECIMAL(20,2) NOT NULL,
    "amountCnyAtOrder" DECIMAL(20,2) NOT NULL,
    "exchangeGainLossCny" DECIMAL(20,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Allocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Shipment" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "number" TEXT NOT NULL,
    "salesOrderId" UUID NOT NULL,
    "shipmentDate" DATE NOT NULL,
    "status" "public"."DocumentStatus" NOT NULL DEFAULT 'APPROVED',
    "manualOverride" BOOLEAN NOT NULL DEFAULT false,
    "overrideReason" TEXT,
    "customerName" TEXT NOT NULL,
    "customerContact" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "customerAddress" TEXT NOT NULL,
    "customerCountry" TEXT NOT NULL,
    "totalAmountNgn" DECIMAL(20,2) NOT NULL,
    "actualRevenueCny" DECIMAL(20,2) NOT NULL,
    "actualCostCny" DECIMAL(20,2) NOT NULL,
    "actualProfitCny" DECIMAL(20,2) NOT NULL,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Shipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ShipmentLine" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "shipmentId" UUID NOT NULL,
    "salesOrderLineId" UUID NOT NULL,
    "skuId" UUID NOT NULL,
    "quantity" DECIMAL(20,6) NOT NULL,
    "unitPriceNgn" DECIMAL(20,2) NOT NULL,
    "amountNgn" DECIMAL(20,2) NOT NULL,
    "unitCostCny" DECIMAL(20,6) NOT NULL,
    "actualCostCny" DECIMAL(20,2) NOT NULL,
    "actualRevenueCny" DECIMAL(20,2) NOT NULL,
    "actualProfitCny" DECIMAL(20,2) NOT NULL,

    CONSTRAINT "ShipmentLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."InventoryMovement" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "skuId" UUID NOT NULL,
    "type" "public"."InventoryMovementType" NOT NULL,
    "quantity" DECIMAL(20,6) NOT NULL,
    "unitCostCny" DECIMAL(20,6) NOT NULL,
    "balanceQuantity" DECIMAL(20,6) NOT NULL,
    "referenceType" "public"."ApprovalDocumentType" NOT NULL,
    "referenceId" UUID NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InventoryMovement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ApprovalLog" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "documentType" "public"."ApprovalDocumentType" NOT NULL,
    "documentId" UUID NOT NULL,
    "documentNo" TEXT NOT NULL,
    "stage" "public"."ApprovalStage" NOT NULL,
    "sequence" INTEGER NOT NULL,
    "status" "public"."ApprovalStatus" NOT NULL DEFAULT 'AUTO_APPROVED',
    "actorRole" "public"."Role" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApprovalLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Tenant_slug_key" ON "public"."Tenant"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "public"."User"("email");

-- CreateIndex
CREATE INDEX "User_tenantId_active_idx" ON "public"."User"("tenantId", "active");

-- CreateIndex
CREATE INDEX "Product_tenantId_active_idx" ON "public"."Product"("tenantId", "active");

-- CreateIndex
CREATE UNIQUE INDEX "Product_tenantId_code_key" ON "public"."Product"("tenantId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "Product_tenantId_name_spec_packaging_color_unit_key" ON "public"."Product"("tenantId", "name", "spec", "packaging", "color", "unit");

-- CreateIndex
CREATE INDEX "Customer_tenantId_name_idx" ON "public"."Customer"("tenantId", "name");

-- CreateIndex
CREATE INDEX "Customer_tenantId_active_idx" ON "public"."Customer"("tenantId", "active");

-- CreateIndex
CREATE INDEX "ExchangeRate_tenantId_effectiveDate_revision_idx" ON "public"."ExchangeRate"("tenantId", "effectiveDate", "revision");

-- CreateIndex
CREATE UNIQUE INDEX "ExchangeRate_tenantId_effectiveDate_revision_key" ON "public"."ExchangeRate"("tenantId", "effectiveDate", "revision");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentSequence_tenantId_kind_year_key" ON "public"."DocumentSequence"("tenantId", "kind", "year");

-- CreateIndex
CREATE INDEX "Purchase_tenantId_receiptDate_idx" ON "public"."Purchase"("tenantId", "receiptDate");

-- CreateIndex
CREATE UNIQUE INDEX "Purchase_tenantId_number_key" ON "public"."Purchase"("tenantId", "number");

-- CreateIndex
CREATE INDEX "PurchaseLine_tenantId_purchaseId_idx" ON "public"."PurchaseLine"("tenantId", "purchaseId");

-- CreateIndex
CREATE INDEX "PurchaseLine_skuId_idx" ON "public"."PurchaseLine"("skuId");

-- CreateIndex
CREATE INDEX "SalesOrder_tenantId_customerId_orderDate_idx" ON "public"."SalesOrder"("tenantId", "customerId", "orderDate");

-- CreateIndex
CREATE INDEX "SalesOrder_tenantId_status_idx" ON "public"."SalesOrder"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "SalesOrder_tenantId_number_key" ON "public"."SalesOrder"("tenantId", "number");

-- CreateIndex
CREATE INDEX "SalesOrderLine_tenantId_salesOrderId_idx" ON "public"."SalesOrderLine"("tenantId", "salesOrderId");

-- CreateIndex
CREATE INDEX "SalesOrderLine_skuId_idx" ON "public"."SalesOrderLine"("skuId");

-- CreateIndex
CREATE INDEX "Receipt_tenantId_customerId_receiptDate_idx" ON "public"."Receipt"("tenantId", "customerId", "receiptDate");

-- CreateIndex
CREATE INDEX "Receipt_tenantId_status_idx" ON "public"."Receipt"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Receipt_tenantId_number_key" ON "public"."Receipt"("tenantId", "number");

-- CreateIndex
CREATE INDEX "Allocation_tenantId_receiptId_idx" ON "public"."Allocation"("tenantId", "receiptId");

-- CreateIndex
CREATE INDEX "Allocation_tenantId_salesOrderId_idx" ON "public"."Allocation"("tenantId", "salesOrderId");

-- CreateIndex
CREATE INDEX "Shipment_tenantId_salesOrderId_shipmentDate_idx" ON "public"."Shipment"("tenantId", "salesOrderId", "shipmentDate");

-- CreateIndex
CREATE UNIQUE INDEX "Shipment_tenantId_number_key" ON "public"."Shipment"("tenantId", "number");

-- CreateIndex
CREATE INDEX "ShipmentLine_tenantId_shipmentId_idx" ON "public"."ShipmentLine"("tenantId", "shipmentId");

-- CreateIndex
CREATE INDEX "ShipmentLine_salesOrderLineId_idx" ON "public"."ShipmentLine"("salesOrderLineId");

-- CreateIndex
CREATE INDEX "ShipmentLine_skuId_idx" ON "public"."ShipmentLine"("skuId");

-- CreateIndex
CREATE INDEX "InventoryMovement_tenantId_skuId_occurredAt_idx" ON "public"."InventoryMovement"("tenantId", "skuId", "occurredAt");

-- CreateIndex
CREATE INDEX "InventoryMovement_tenantId_referenceType_referenceId_idx" ON "public"."InventoryMovement"("tenantId", "referenceType", "referenceId");

-- CreateIndex
CREATE INDEX "ApprovalLog_tenantId_createdAt_idx" ON "public"."ApprovalLog"("tenantId", "createdAt");

-- CreateIndex
CREATE INDEX "ApprovalLog_tenantId_documentType_documentId_idx" ON "public"."ApprovalLog"("tenantId", "documentType", "documentId");

-- CreateIndex
CREATE UNIQUE INDEX "ApprovalLog_documentType_documentId_stage_key" ON "public"."ApprovalLog"("documentType", "documentId", "stage");

-- AddForeignKey
ALTER TABLE "public"."User" ADD CONSTRAINT "User_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Product" ADD CONSTRAINT "Product_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Customer" ADD CONSTRAINT "Customer_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ExchangeRate" ADD CONSTRAINT "ExchangeRate_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."DocumentSequence" ADD CONSTRAINT "DocumentSequence_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Purchase" ADD CONSTRAINT "Purchase_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."PurchaseLine" ADD CONSTRAINT "PurchaseLine_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."PurchaseLine" ADD CONSTRAINT "PurchaseLine_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "public"."Purchase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."PurchaseLine" ADD CONSTRAINT "PurchaseLine_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "public"."Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."SalesOrder" ADD CONSTRAINT "SalesOrder_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."SalesOrder" ADD CONSTRAINT "SalesOrder_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "public"."Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."SalesOrder" ADD CONSTRAINT "SalesOrder_exchangeRateId_fkey" FOREIGN KEY ("exchangeRateId") REFERENCES "public"."ExchangeRate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."SalesOrderLine" ADD CONSTRAINT "SalesOrderLine_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."SalesOrderLine" ADD CONSTRAINT "SalesOrderLine_salesOrderId_fkey" FOREIGN KEY ("salesOrderId") REFERENCES "public"."SalesOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."SalesOrderLine" ADD CONSTRAINT "SalesOrderLine_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "public"."Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Receipt" ADD CONSTRAINT "Receipt_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Receipt" ADD CONSTRAINT "Receipt_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "public"."Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Receipt" ADD CONSTRAINT "Receipt_exchangeRateId_fkey" FOREIGN KEY ("exchangeRateId") REFERENCES "public"."ExchangeRate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Allocation" ADD CONSTRAINT "Allocation_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Allocation" ADD CONSTRAINT "Allocation_receiptId_fkey" FOREIGN KEY ("receiptId") REFERENCES "public"."Receipt"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Allocation" ADD CONSTRAINT "Allocation_salesOrderId_fkey" FOREIGN KEY ("salesOrderId") REFERENCES "public"."SalesOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Shipment" ADD CONSTRAINT "Shipment_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Shipment" ADD CONSTRAINT "Shipment_salesOrderId_fkey" FOREIGN KEY ("salesOrderId") REFERENCES "public"."SalesOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ShipmentLine" ADD CONSTRAINT "ShipmentLine_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ShipmentLine" ADD CONSTRAINT "ShipmentLine_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "public"."Shipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ShipmentLine" ADD CONSTRAINT "ShipmentLine_salesOrderLineId_fkey" FOREIGN KEY ("salesOrderLineId") REFERENCES "public"."SalesOrderLine"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ShipmentLine" ADD CONSTRAINT "ShipmentLine_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "public"."Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."InventoryMovement" ADD CONSTRAINT "InventoryMovement_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."InventoryMovement" ADD CONSTRAINT "InventoryMovement_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "public"."Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ApprovalLog" ADD CONSTRAINT "ApprovalLog_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
