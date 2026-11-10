import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z, ZodError } from "zod";
import { localeFromRequest, type Locale } from "./locale";

const messages: Record<string, { zh: string; en: string }> = {
  UNAUTHORIZED: { zh: "请先登录", en: "Authentication required" },
  INVALID_CREDENTIALS: { zh: "邮箱或密码错误", en: "Invalid email or password" },
  FORBIDDEN: { zh: "没有执行此操作的权限", en: "You do not have permission to perform this action" },
  ACCOUNT_DISABLED: { zh: "账号已停用", en: "This account is disabled" },
  TENANT_SUSPENDED: { zh: "租户已停用", en: "This tenant is suspended" },
  TENANT_REQUIRED: { zh: "该操作仅限租户用户", en: "This operation is only available to tenant users" },
  NOT_FOUND: { zh: "资源不存在", en: "Resource not found" },
  VALIDATION_ERROR: { zh: "请求参数无效", en: "Invalid request parameters" },
  DUPLICATE: { zh: "唯一编码或单号已存在", en: "A unique code or document number already exists" },
  CONFLICT: { zh: "数据已被修改，请重试", en: "Data was modified; please retry" },
  INVALID_ROLE_TENANT: { zh: "角色与租户归属不匹配", en: "Role and tenant assignment do not match" },
  INVALID_BUSINESS_DATE: { zh: "业务日期无效", en: "Invalid business date" },
  EXCHANGE_RATE_NOT_FOUND: { zh: "业务日期之前没有可用汇率", en: "No exchange rate is available on or before the business date" },
  SAME_SKU_DUPLICATED: { zh: "同一单据不能重复 SKU", en: "A SKU cannot appear twice in the same document" },
  SAME_LINE_DUPLICATED: { zh: "同一发货单不能重复订单行", en: "An order line cannot appear twice in the same shipment" },
  CUSTOMER_MISMATCH: { zh: "客户不一致或跨租户", en: "Customer mismatch or cross-tenant access" },
  ALLOCATION_EXCEEDS_RECEIPT: { zh: "核销金额超过收款未核销余额", en: "Allocation exceeds the receipt's unallocated balance" },
  ALLOCATION_EXCEEDS_ORDER: { zh: "核销金额超过订单未收余额", en: "Allocation exceeds the sales order's outstanding balance" },
  SHIPMENT_LIMIT_EXCEEDED: { zh: "发货数量超过累计核销比例或订单剩余数量", en: "Shipment exceeds the paid ratio or remaining order quantity" },
  OVERRIDE_REASON_REQUIRED: { zh: "人工放行必须填写原因", en: "A reason is required for manual override" },
  OVERRIDE_FINANCE_ONLY: { zh: "仅财务可人工放行", en: "Only finance can manually override shipment limits" },
  INSUFFICIENT_STOCK: { zh: "库存不足", en: "Insufficient stock" },
  INACTIVE_RECORD: { zh: "SKU 或客户已停用", en: "The SKU or customer is inactive" },
  INACTIVE_WAREHOUSE: { zh: "仓库已停用", en: "The warehouse is inactive" },
  WAREHOUSE_HAS_STOCK: { zh: "仓库仍有非零库存，不能停用", en: "A warehouse with non-zero stock cannot be deactivated" },
  LAST_ACTIVE_WAREHOUSE: { zh: "至少需要保留一个启用的仓库", en: "At least one active warehouse is required" },
  INTERNAL_ERROR: { zh: "服务器内部错误", en: "Internal server error" },
};

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    public details?: unknown,
  ) {
    super(code);
    this.name = "ApiError";
  }
}

export function translatedMessage(code: string, locale: Locale): string {
  const entry = messages[code] ?? messages.INTERNAL_ERROR;
  return entry[locale];
}

export function errorResponse(error: unknown, request: Request): NextResponse {
  const locale = localeFromRequest(request);
  if (error instanceof ApiError) {
    return NextResponse.json(
      { error: { code: error.code, message: translatedMessage(error.code, locale), ...(error.details === undefined ? {} : { details: error.details }) } },
      { status: error.status },
    );
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: translatedMessage("VALIDATION_ERROR", locale), details: z.treeifyError(error) } },
      { status: 400 },
    );
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") return errorResponse(new ApiError(409, "DUPLICATE"), request);
    if (error.code === "P2025") return errorResponse(new ApiError(404, "NOT_FOUND"), request);
    if (error.code === "P2034") return errorResponse(new ApiError(409, "CONFLICT"), request);
  }
  console.error(error);
  return NextResponse.json(
    { error: { code: "INTERNAL_ERROR", message: translatedMessage("INTERNAL_ERROR", locale) } },
    { status: 500 },
  );
}
