// Issued invoices and printed documents (backend: documents.py, `invoices`).
import type { Lang, TranslationKey } from "@/lib/i18n";
import { localizedDetail } from "@/lib/errors";
import { EinvoiceStatus, problemText } from "@/lib/sef";

export type Invoice = {
  id: string;
  order_id: string;
  number: string;
  status: "issued" | "storno";
  issue_date: string;
  delivery_date: string;
  due_date: string | null;
  buyer_name: string;
  buyer: { pib?: string };
  subtotal: number;
  vat: number;
  grand: number;
  missing: string[];
  storno_date: string | null;
  storno_reason: string | null;
  sef_status: EinvoiceStatus | null;
};

export type InvoicePreview = {
  errors: string[]; // stop the issue
  missing: string[]; // data the law asks for: the admin may confirm and issue anyway
  manual_numbering: boolean;
  issue_date: string;
  delivery_date: string;
  due_date: string | null;
  sef_hint: boolean;
  html: string;
};

const OWN: Record<string, [string, string]> = {
  "seller.address": ["Firma: adresa", "Company: address"],
  "buyer.address": ["Kupac: adresa", "Customer: address"],
  "seller.pib": ["Firma: PIB", "Company: tax ID (PIB)"],
  "buyer.pib": ["Kupac: PIB", "Customer: tax ID (PIB)"],
  "seller.city": ["Firma: grad (mesto izdavanja)", "Company: city (place of issue)"],
  vat_note: ["osnov za neobračunavanje PDV-a (stavka ima stopu 0%)", "the ground for not charging VAT (a line has the 0% rate)"],
};

export function invoiceProblem(code: string, lang: Lang): string {
  return OWN[code]?.[lang === "en" ? 1 : 0] ?? problemText(code, lang);
}

/** Error text of a failed invoice call: a list of problem codes or a known message. */
export async function invoiceError(res: Response, lang: Lang, t: (key: TranslationKey) => string): Promise<string> {
  const detail = (await res.json().catch(() => ({})))?.detail;
  if (Array.isArray(detail?.problems)) return detail.problems.map((p: string) => invoiceProblem(p, lang)).join("; ");
  return localizedDetail(detail, t, t("actionFailed"));
}
