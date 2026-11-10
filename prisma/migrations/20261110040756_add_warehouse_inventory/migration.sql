BEGIN;

-- CreateTable
CREATE TABLE "public"."Warehouse" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "country" TEXT NOT NULL DEFAULT 'Nigeria',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Warehouse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."WarehouseStock" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "warehouseId" UUID NOT NULL,
    "skuId" UUID NOT NULL,
    "stockQuantity" DECIMAL(20,6) NOT NULL DEFAULT 0,
    "movingAverageCostCny" DECIMAL(20,6) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WarehouseStock_pkey" PRIMARY KEY ("id")
);

-- Add the new required relations as nullable so existing rows can be backfilled safely.
ALTER TABLE "public"."InventoryMovement" ADD COLUMN "warehouseId" UUID;
ALTER TABLE "public"."Purchase" ADD COLUMN "warehouseId" UUID;
ALTER TABLE "public"."Shipment" ADD COLUMN "warehouseId" UUID;

-- CreateIndex
CREATE INDEX "Warehouse_tenantId_active_idx" ON "public"."Warehouse"("tenantId", "active");
CREATE UNIQUE INDEX "Warehouse_tenantId_code_key" ON "public"."Warehouse"("tenantId", "code");
CREATE INDEX "WarehouseStock_tenantId_skuId_idx" ON "public"."WarehouseStock"("tenantId", "skuId");
CREATE INDEX "WarehouseStock_warehouseId_idx" ON "public"."WarehouseStock"("warehouseId");
CREATE UNIQUE INDEX "WarehouseStock_tenantId_warehouseId_skuId_key" ON "public"."WarehouseStock"("tenantId", "warehouseId", "skuId");
CREATE INDEX "InventoryMovement_tenantId_warehouseId_skuId_occurredAt_idx" ON "public"."InventoryMovement"("tenantId", "warehouseId", "skuId", "occurredAt");
CREATE INDEX "Purchase_tenantId_warehouseId_idx" ON "public"."Purchase"("tenantId", "warehouseId");
CREATE INDEX "Shipment_tenantId_warehouseId_idx" ON "public"."Shipment"("tenantId", "warehouseId");

-- AddForeignKey
ALTER TABLE "public"."Warehouse" ADD CONSTRAINT "Warehouse_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."WarehouseStock" ADD CONSTRAINT "WarehouseStock_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."WarehouseStock" ADD CONSTRAINT "WarehouseStock_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "public"."Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."WarehouseStock" ADD CONSTRAINT "WarehouseStock_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "public"."Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."Purchase" ADD CONSTRAINT "Purchase_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "public"."Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."Shipment" ADD CONSTRAINT "Shipment_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "public"."Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."InventoryMovement" ADD CONSTRAINT "InventoryMovement_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "public"."Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Every existing tenant receives one default warehouse without changing tenant or document ids.
INSERT INTO "public"."Warehouse" (
    "id", "tenantId", "code", "name", "address", "country", "active", "createdAt", "updatedAt"
)
SELECT
    gen_random_uuid(), "id", 'MAIN', 'Default warehouse', 'Default warehouse', 'Nigeria', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "public"."Tenant";

-- Preserve all historical references by assigning them to the tenant's default warehouse.
UPDATE "public"."Purchase" AS "purchase"
SET "warehouseId" = "warehouse"."id"
FROM "public"."Warehouse" AS "warehouse"
WHERE "warehouse"."tenantId" = "purchase"."tenantId"
  AND "warehouse"."code" = 'MAIN';

UPDATE "public"."Shipment" AS "shipment"
SET "warehouseId" = "warehouse"."id"
FROM "public"."Warehouse" AS "warehouse"
WHERE "warehouse"."tenantId" = "shipment"."tenantId"
  AND "warehouse"."code" = 'MAIN';

UPDATE "public"."InventoryMovement" AS "movement"
SET "warehouseId" = "warehouse"."id"
FROM "public"."Warehouse" AS "warehouse"
WHERE "warehouse"."tenantId" = "movement"."tenantId"
  AND "warehouse"."code" = 'MAIN';

-- The initial per-warehouse balances and costs exactly reproduce each Product's global totals.
INSERT INTO "public"."WarehouseStock" (
    "id", "tenantId", "warehouseId", "skuId", "stockQuantity", "movingAverageCostCny", "createdAt", "updatedAt"
)
SELECT
    gen_random_uuid(), "product"."tenantId", "warehouse"."id", "product"."id",
    "product"."stockQuantity", "product"."movingAverageCostCny", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "public"."Product" AS "product"
JOIN "public"."Warehouse" AS "warehouse"
  ON "warehouse"."tenantId" = "product"."tenantId"
 AND "warehouse"."code" = 'MAIN';

-- Fail the whole migration rather than applying a partial or inconsistent backfill.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM "public"."Purchase" WHERE "warehouseId" IS NULL
        UNION ALL
        SELECT 1 FROM "public"."Shipment" WHERE "warehouseId" IS NULL
        UNION ALL
        SELECT 1 FROM "public"."InventoryMovement" WHERE "warehouseId" IS NULL
    ) THEN
        RAISE EXCEPTION 'Warehouse backfill did not cover every historical document and movement';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM "public"."Product" AS "product"
        LEFT JOIN "public"."WarehouseStock" AS "stock" ON "stock"."skuId" = "product"."id"
        GROUP BY "product"."id", "product"."stockQuantity"
        HAVING COALESCE(SUM("stock"."stockQuantity"), 0) <> "product"."stockQuantity"
    ) THEN
        RAISE EXCEPTION 'Warehouse stock backfill does not match Product stock totals';
    END IF;
END $$;

ALTER TABLE "public"."InventoryMovement" ALTER COLUMN "warehouseId" SET NOT NULL;
ALTER TABLE "public"."Purchase" ALTER COLUMN "warehouseId" SET NOT NULL;
ALTER TABLE "public"."Shipment" ALTER COLUMN "warehouseId" SET NOT NULL;

COMMIT;
