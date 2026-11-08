"use client";

import { Plus, Trash2 } from "lucide-react";
import { useI18n } from "@/i18n/context";
import type { Product } from "./types";
import { numberValue } from "./api";
import { Button, IconButton } from "./ui";

export interface DocumentLineInput {
  key: string;
  skuId: string;
  quantity: string;
  unitPrice: string;
}

export function emptyDocumentLine(): DocumentLineInput {
  return { key: crypto.randomUUID(), skuId: "", quantity: "1", unitPrice: "" };
}

export function DocumentLinesEditor({ products, lines, onChange, mode }: { products: Product[]; lines: DocumentLineInput[]; onChange: (lines: DocumentLineInput[]) => void; mode: "purchase" | "sales" }) {
  const { t, formatMoney, formatNumber } = useI18n();
  const currency = mode === "purchase" ? "CNY" : "NGN";
  const update = (key: string, field: keyof Omit<DocumentLineInput, "key">, value: string) => onChange(lines.map((line) => line.key === key ? { ...line, [field]: value } : line));
  const total = lines.reduce((sum, line) => sum + numberValue(line.quantity) * numberValue(line.unitPrice), 0);
  const activeProducts = products.filter((product) => product.active || lines.some((line) => line.skuId === product.id));

  return <div className="document-lines">
    <div className="line-editor-header"><div><h3>{mode === "purchase" ? t("purchaseLines") : t("orderLines")}</h3><p>{t("validationDuplicateSku")}</p></div><Button type="button" variant="secondary" size="sm" onClick={() => onChange([...lines, emptyDocumentLine()])}><Plus size={15} />{t("addLine")}</Button></div>
    <div className="line-editor-table table-scroll"><table className="data-table"><thead><tr><th>{t("skuCode")}</th><th>{t("quantity")}</th><th>{mode === "purchase" ? t("unitCostCny") : t("unitPriceNgn")}</th><th>{t("amount")}</th><th><span className="sr-only">{t("actions")}</span></th></tr></thead><tbody>
      {lines.map((line) => <tr key={line.key}>
        <td className="line-sku"><select className="input" value={line.skuId} onChange={(event) => update(line.key, "skuId", event.target.value)} required><option value="">{t("selectSku")}</option>{activeProducts.map((product) => <option value={product.id} key={product.id}>{product.code} · {product.name} ({formatNumber(product.stockQuantity)} {product.unit})</option>)}</select></td>
        <td><input className="input numeric" type="number" min="0.000001" step="0.000001" value={line.quantity} onChange={(event) => update(line.key, "quantity", event.target.value)} required /></td>
        <td><input className="input numeric" type="number" min="0.01" step="0.01" value={line.unitPrice} onChange={(event) => update(line.key, "unitPrice", event.target.value)} required placeholder="0.00" /></td>
        <td className="numeric money-cell">{formatMoney(numberValue(line.quantity) * numberValue(line.unitPrice), currency)}</td>
        <td><IconButton type="button" label={t("removeLine")} disabled={lines.length === 1} onClick={() => onChange(lines.filter((item) => item.key !== line.key))}><Trash2 size={16} /></IconButton></td>
      </tr>)}
    </tbody></table></div>
    <div className="document-total"><span>{mode === "purchase" ? t("purchaseTotalCny") : t("orderTotalNgn")}</span><strong>{formatMoney(total, currency)}</strong></div>
  </div>;
}
