import test from "node:test";
import assert from "node:assert/strict";
import { localeFromRequest, normalizeLocale } from "../src/lib/locale";
import { translatedMessage } from "../src/lib/errors";

test("locale 支持 URL、Accept-Language 和中英文回退", () => {
  assert.equal(normalizeLocale("zh-CN"), "zh");
  assert.equal(normalizeLocale("en-US"), "en");
  assert.equal(normalizeLocale("fr"), undefined);
  assert.equal(localeFromRequest(new Request("http://local/zh/api/products")), "zh");
  assert.equal(localeFromRequest(new Request("http://local/api/products?locale=en")), "en");
  assert.equal(localeFromRequest(new Request("http://local/api/products", { headers: { "accept-language": "en-US,en;q=0.9" } })), "en");
  assert.equal(localeFromRequest(new Request("http://local/api/products")), "zh");
});

test("权限错误提供中英文信息", () => {
  assert.equal(translatedMessage("FORBIDDEN", "zh"), "没有执行此操作的权限");
  assert.equal(translatedMessage("FORBIDDEN", "en"), "You do not have permission to perform this action");
});
