import Decimal from "decimal.js";

Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_UP });
export type Numeric = Decimal.Value;

export function decimal(value: Numeric): Decimal {
  return new Decimal(value);
}

export function money(value: Numeric): Decimal {
  return decimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function quantity(value: Numeric): Decimal {
  return decimal(value).toDecimalPlaces(6, Decimal.ROUND_HALF_UP);
}

export function movingAverageCost(stock: Numeric, oldCost: Numeric, incoming: Numeric, unitCost: Numeric): Decimal {
  const oldStock = decimal(stock);
  const qty = decimal(incoming);
  const newStock = oldStock.plus(qty);
  if (newStock.lte(0)) throw new RangeError("Stock must remain positive");
  return oldStock.times(oldCost).plus(qty.times(unitCost)).div(newStock).toDecimalPlaces(6, Decimal.ROUND_HALF_UP);
}

export function purchaseLineTotal(qty: Numeric, unitCost: Numeric): Decimal {
  return money(decimal(qty).times(unitCost));
}

export function salesLineCalculation(qty: Numeric, unitPriceNgn: Numeric, rate: Numeric, costSnapshot: Numeric) {
  const amountNgn = money(decimal(qty).times(unitPriceNgn));
  const revenueCny = money(amountNgn.times(rate));
  const estimatedCostCny = money(decimal(qty).times(costSnapshot));
  return {
    amountNgn,
    revenueCny,
    estimatedCostCny,
    estimatedProfitCny: revenueCny.minus(estimatedCostCny),
  };
}

export function allocationCalculation(amountNgn: Numeric, receiptRate: Numeric, orderRate: Numeric) {
  const amountCnyAtReceipt = money(decimal(amountNgn).times(receiptRate));
  const amountCnyAtOrder = money(decimal(amountNgn).times(orderRate));
  return {
    amountCnyAtReceipt,
    amountCnyAtOrder,
    exchangeGainLossCny: amountCnyAtReceipt.minus(amountCnyAtOrder),
  };
}

export function availableReceiptBalance(amount: Numeric, allocated: Numeric): Decimal {
  return money(decimal(amount).minus(allocated));
}

export function availableOrderBalance(total: Numeric, allocated: Numeric): Decimal {
  return money(decimal(total).minus(allocated));
}

export function shipmentRatioLimit(lineQuantity: Numeric, orderTotalNgn: Numeric, allocatedNgn: Numeric): Decimal {
  if (decimal(orderTotalNgn).lte(0)) return new Decimal(0);
  const ratio = Decimal.min(1, decimal(allocatedNgn).div(orderTotalNgn));
  return quantity(decimal(lineQuantity).times(ratio));
}

export function canShipQuantity(input: {
  lineQuantity: Numeric;
  alreadyShipped: Numeric;
  requested: Numeric;
  orderTotalNgn: Numeric;
  allocatedNgn: Numeric;
  manualOverride: boolean;
}): boolean {
  const requested = decimal(input.requested);
  if (requested.lte(0)) return false;
  const cumulative = decimal(input.alreadyShipped).plus(requested);
  if (cumulative.gt(input.lineQuantity)) return false;
  if (input.manualOverride) return true;
  return cumulative.lte(shipmentRatioLimit(input.lineQuantity, input.orderTotalNgn, input.allocatedNgn));
}

export function shipmentLineCalculation(qty: Numeric, unitPriceNgn: Numeric, orderRate: Numeric, currentCost: Numeric) {
  const amountNgn = money(decimal(qty).times(unitPriceNgn));
  const actualRevenueCny = money(amountNgn.times(orderRate));
  const actualCostCny = money(decimal(qty).times(currentCost));
  return {
    amountNgn,
    actualRevenueCny,
    actualCostCny,
    actualProfitCny: actualRevenueCny.minus(actualCostCny),
  };
}
