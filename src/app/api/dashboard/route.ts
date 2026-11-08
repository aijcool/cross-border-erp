import Decimal from "decimal.js";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireTenant } from "@/lib/auth";
import { json } from "@/lib/http";
import { errorResponse } from "@/lib/errors";
import { decimal } from "@/lib/finance";

export async function GET(request: Request) {
  try {
    const auth = await requireTenant(Role.TENANT_ADMIN, Role.SALES, Role.WAREHOUSE, Role.FINANCE, Role.MANAGER);
    const tenantId = auth.tenantId;
    const [orders, receipts, shipments, products, purchaseAggregate, allocationAggregate, customerCount] = await Promise.all([
      prisma.salesOrder.findMany({ where: { tenantId }, select: { totalAmountNgn: true, allocatedAmountNgn: true, revenueCny: true, estimatedProfitCny: true } }),
      prisma.receipt.findMany({ where: { tenantId }, select: { amountNgn: true, allocatedAmountNgn: true } }),
      prisma.shipment.findMany({ where: { tenantId }, select: { actualRevenueCny: true, actualProfitCny: true } }),
      prisma.product.findMany({ where: { tenantId }, select: { stockQuantity: true, movingAverageCostCny: true } }),
      prisma.purchase.aggregate({ where: { tenantId }, _sum: { totalAmountCny: true } }),
      prisma.allocation.aggregate({ where: { tenantId }, _sum: { exchangeGainLossCny: true } }),
      prisma.customer.count({ where: { tenantId } }),
    ]);
    const sum = <T>(items: T[], select: (item: T) => Decimal.Value) => items.reduce((total, item) => total.plus(select(item)), new Decimal(0));
    const orderRevenue = sum(orders, (order) => order.revenueCny);
    const estimatedProfit = sum(orders, (order) => order.estimatedProfitCny);
    const actualRevenue = sum(shipments, (shipment) => shipment.actualRevenueCny);
    const actualProfit = sum(shipments, (shipment) => shipment.actualProfitCny);
    const inventoryValue = sum(products, (product) => decimal(product.stockQuantity).times(product.movingAverageCostCny));
    return json({
      counts: { salesOrders: orders.length, receipts: receipts.length, shipments: shipments.length, skus: products.length, customers: customerCount },
      sales: {
        totalNgn: sum(orders, (order) => order.totalAmountNgn).toFixed(2),
        outstandingNgn: sum(orders, (order) => decimal(order.totalAmountNgn).minus(order.allocatedAmountNgn)).toFixed(2),
        estimatedRevenueCny: orderRevenue.toFixed(2),
        estimatedProfitCny: estimatedProfit.toFixed(2),
      },
      receipts: {
        totalNgn: sum(receipts, (receipt) => receipt.amountNgn).toFixed(2),
        unallocatedNgn: sum(receipts, (receipt) => decimal(receipt.amountNgn).minus(receipt.allocatedAmountNgn)).toFixed(2),
        exchangeGainLossCny: decimal(allocationAggregate._sum.exchangeGainLossCny ?? 0).toFixed(2),
      },
      purchases: { totalCny: decimal(purchaseAggregate._sum.totalAmountCny ?? 0).toFixed(2) },
      shipments: { actualRevenueCny: actualRevenue.toFixed(2), actualProfitCny: actualProfit.toFixed(2) },
      inventory: { valueCny: inventoryValue.toFixed(2) },
    });
  } catch (error) {
    return errorResponse(error, request);
  }
}
