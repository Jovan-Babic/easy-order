import dayjs from "dayjs";
import { Order } from "@/src/api";
import { translations, Lang } from "@/src/i18n";
import { lineQtyLabel, perUnit } from "@/src/utils/units";
import { computeTotals, effectiveDiscountPct, effectiveQty, invoiceLines, isShipped, lineNet, money } from "@/src/calc";

export type InvoiceContact = {
  pib?: string;
  phone?: string;
  address?: string;
  email?: string;
  payment_terms_days?: number | null; // the customer's current terms (older orders have none of their own)
};

// Payment terms as on the order, else the customer's current ones; null = not set.
export function invoiceTerms(order: Order, contact?: InvoiceContact): number | null {
  return order.payment_terms_days ?? contact?.payment_terms_days ?? null;
}

export type DocumentKind = "order" | "invoice";

// The order as one of its documents states it: a purchase order goes by the ordered quantities, whatever was shipped
// later, and carries no invoice data.
export function asDocument(order: Order, kind: DocumentKind): Order {
  return kind === "invoice" ? order : { ...order, status: "new", invoice_number: null, invoiced_at: null };
}

function termsText(days: number, t: (typeof translations)[Lang]): string {
  return days === 0 ? t.paymentTermsNow : t.paymentTermsDaysN.replace("{n}", String(days));
}

// The document as plain text (copy, email body). The PDF comes from the backend (api.getOrderDocument).
export function buildInvoiceText(
  source: Order,
  kind: DocumentKind,
  lang: Lang,
  info: InvoiceContact & { company?: string; supply_date?: string | null; due_date?: string | null } = {}
): string {
  const order = asDocument(source, kind);
  const contact = info;
  const t = translations[lang];
  const lines: string[] = [];
  lines.push([kind === "invoice" ? t.invoiceTitle : t.orderTitle, info.company].filter(Boolean).join(" - "));
  lines.push("========================================");
  lines.push(`${t.customer}: ${order.customer_name}`);
  if (contact?.pib) lines.push(`${t.pib}: ${contact.pib}`);
  if (contact?.address) lines.push(`${t.address}: ${contact.address}`);
  if (contact?.phone) lines.push(`${t.phone}: ${contact.phone}`);
  if (contact?.email) lines.push(`${t.email}: ${contact.email}`);
  const terms = invoiceTerms(order, contact);
  if (terms != null) lines.push(`${t.paymentTerms}: ${termsText(terms, t)}`);
  if (order.invoice_number) lines.push(`${t.invoiceNumber}: ${order.invoice_number}`);
  if (order.invoiced_at) {
    lines.push(`${t.invoiceDate}: ${dayjs(order.invoiced_at).format("DD.MM.YYYY")}`);
    if (info.supply_date) lines.push(`${t.supplyDate}: ${dayjs(info.supply_date).format("DD.MM.YYYY")}`);
    if (info.due_date) lines.push(`${t.dueDate}: ${dayjs(info.due_date).format("DD.MM.YYYY")}`);
    lines.push(`${t.orderDate}: ${dayjs(order.created_at).format("DD.MM.YYYY HH:mm")}`);
  } else {
    lines.push(`${t.date}: ${dayjs(order.created_at).format("DD.MM.YYYY HH:mm")}`);
  }
  lines.push("");

  const shipped = isShipped(order);
  invoiceLines(order).forEach((it, idx) => {
    lines.push(`${idx + 1}. ${it.sku ? `[${it.sku}] ` : ""}${it.name}`);
    if (it.manufacturer) lines.push(`   ${t.manufacturer}: ${it.manufacturer}`);
    if (kind === "order") {
      lines.push(`   ${t.quantity}: ${lineQtyLabel(it.ordered_qty, it)}`, "");
      return; // the purchase order has no prices
    }
    lines.push(`   ${t.priceNoVat}: ${money(it.price_no_vat ?? 0)}${perUnit(it)}`);
    lines.push(`   ${t.orderedPieces}: ${lineQtyLabel(effectiveQty(it, shipped), it)}`);
    lines.push(`   ${t.supplierDiscount}: ${it.discount ?? 0}%`);
    lines.push(`   ${t.additionalDiscount}: ${it.additional_discount ?? 0}%`);
    lines.push(`   ${t.totalDiscount}: ${money(effectiveDiscountPct(it))}%`);
    lines.push(`   ${t.vatRate}: ${it.vat_rate ?? 0}%`);
    lines.push(`   ${t.lineTotal}: ${money(lineNet(it, shipped))}`);
    lines.push("");
  });

  if (kind === "order") return lines.join("\n").trimEnd();

  const totals = computeTotals(order);
  lines.push("----------------------------------------");
  lines.push(`${t.subtotal}: ${money(totals.subtotal)}`);
  lines.push(`${t.vat}: ${money(totals.vat)}`);
  lines.push(`${t.grandTotal}: ${money(totals.grand)}`);
  return lines.join("\n");
}
