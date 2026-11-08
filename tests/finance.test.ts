import test from "node:test";
import assert from "node:assert/strict";
import {
  allocationCalculation,
  availableOrderBalance,
  availableReceiptBalance,
  canShipQuantity,
  money,
  movingAverageCost,
  salesLineCalculation,
  shipmentLineCalculation,
  shipmentRatioLimit,
} from "../src/lib/finance";

test("采购使用加权移动平均成本并保留精度", () => {
  assert.equal(movingAverageCost(10, "2.50", 10, "4.00").toFixed(6), "3.250000");
  assert.equal(movingAverageCost("0", 0, 3, "1.23456789").toFixed(6), "1.234568");
});

test("销售按锁定汇率和成本快照计算逐行收入与利润", () => {
  const result = salesLineCalculation(3, "100.10", "0.005", "12.20");
  assert.equal(result.amountNgn.toFixed(2), "300.30");
  assert.equal(result.revenueCny.toFixed(2), "1.50");
  assert.equal(result.estimatedCostCny.toFixed(2), "36.60");
  assert.equal(result.estimatedProfitCny.toFixed(2), "-35.10");
});

test("汇兑损益严格按两侧分别四舍五入后相减", () => {
  const result = allocationCalculation("100.00", "0.00505", "0.00495");
  assert.equal(result.amountCnyAtReceipt.toFixed(2), "0.51");
  assert.equal(result.amountCnyAtOrder.toFixed(2), "0.50");
  assert.equal(result.exchangeGainLossCny.toFixed(2), "0.01");
});

test("核销余额不可为负的判断基础正确", () => {
  assert.equal(availableReceiptBalance("1000", "250.10").toFixed(2), "749.90");
  assert.equal(availableOrderBalance("2000", "1999.99").toFixed(2), "0.01");
});

test("默认发货限制同时约束累计核销比例与订单数量", () => {
  assert.equal(shipmentRatioLimit(100, 1000, 400).toFixed(6), "40.000000");
  assert.equal(canShipQuantity({
    lineQuantity: 100, alreadyShipped: 20, requested: 20,
    orderTotalNgn: 1000, allocatedNgn: 400, manualOverride: false,
  }), true);
  assert.equal(canShipQuantity({
    lineQuantity: 100, alreadyShipped: 20, requested: 21,
    orderTotalNgn: 1000, allocatedNgn: 400, manualOverride: false,
  }), false);
  assert.equal(canShipQuantity({
    lineQuantity: 100, alreadyShipped: 90, requested: 11,
    orderTotalNgn: 1000, allocatedNgn: 1000, manualOverride: true,
  }), false);
  assert.equal(canShipQuantity({
    lineQuantity: 100, alreadyShipped: 90, requested: 10,
    orderTotalNgn: 1000, allocatedNgn: 0, manualOverride: true,
  }), true);
});

test("实际发货收入使用订单汇率而成本使用当前移动平均", () => {
  const result = shipmentLineCalculation(2, "500", "0.01", "2.345");
  assert.equal(result.actualRevenueCny.toFixed(2), "10.00");
  assert.equal(result.actualCostCny.toFixed(2), "4.69");
  assert.equal(result.actualProfitCny.toFixed(2), "5.31");
  assert.equal(money("1.005").toFixed(2), "1.01");
});
