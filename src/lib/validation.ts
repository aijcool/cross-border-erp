import { z } from "zod";
import Decimal from "decimal.js";

export const dateSchema = z.coerce.date().refine((value) => !Number.isNaN(value.getTime()), "Invalid date");
export const decimalString = z.union([z.string(), z.number()]).refine((value) => {
  try {
    return new Decimal(value).isFinite();
  } catch {
    return false;
  }
}, "Invalid decimal");

function atScale(scale: number) {
  return decimalString.refine((value) => {
    const parsed = new Decimal(value);
    return parsed.isPositive() && (parsed.decimalPlaces() ?? 0) <= scale;
  }, `Must be positive with at most ${scale} decimal places`);
}

export const positiveDecimal = decimalString.refine((value) => new Decimal(value).gt(0), "Must be positive");
export const positiveMoney = atScale(2);
export const positiveQuantity = atScale(6);
export const positiveRate = atScale(10);
export const nonNegativeDecimal = decimalString.refine((value) => new Decimal(value).gte(0), "Must be non-negative");
export const nonNegativeMoney = decimalString.refine((value) => {
  const parsed = new Decimal(value);
  return parsed.gte(0) && (parsed.decimalPlaces() ?? 0) <= 2;
}, "Must be non-negative with at most 2 decimal places");
export const trimmed = z.string().trim().min(1).max(300);
export const localeSchema = z.enum(["zh", "en"]).optional();
