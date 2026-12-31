import type { TranslationKey } from "@/lib/i18n";
import { serverErrorText } from "@/lib/serverErrors";

// Backend error details the user can act on, shown in the chosen language.
const KNOWN: Record<string, TranslationKey> = {
  "Seat limit reached for this role": "errSeatLimit",
  "This sales rep's details cannot be changed right now - contact support": "errSharedRepLocked",
  "A sales rep of several clients stays a sales rep": "errSharedRepRole",
  "Subscription blocked": "errSubscriptionBlocked",
  "Unit cannot be changed: the product has stock or orders": "errUnitLocked",
  "Packaging is only for products counted in pieces": "errPackagingCount",
  "Group, base unit and factor cannot change while the unit is in use": "errUnitInUse",
  "A unit with that code already exists": "errUnitExists",
  "Customer has orders - deactivate the customer instead of deleting it": "errCustomerHasOrders",
  "Product is on orders - set it inactive instead of deleting it": "errProductHasOrders",
  "User has orders - deactivate the account instead of deleting it": "errUserHasOrders",
  "Use change-password to change your own password": "errOwnPassword",
  "Product code may only contain letters, digits and - . / _ (max 32 characters)": "errSkuChars",
  "Reason expiry needs expiry tracking": "errFocusExpiryTracking",
  "A route cannot start in the past": "errRoutePast",
  "Customer is already on a route": "errOnRoute",
  "Order has an issued invoice": "errOrderInvoiced",
  "Order has an issued e-invoice": "errOrderEinvoiced",
  "Order has an invoice - it cannot be deleted": "errOrderHasInvoice",
  "Invoice is already stornoed": "errInvoiceStornoed",
  "Set the invoice prefix for this client first": "errInvoicePrefix",
  "Invoice number is already used": "errInvoiceNumberUsed",
  "Only a shipped order can be invoiced": "errInvoiceNotShipped",
  "A delivery note is made for an order that is being packed or was shipped": "errDeliveryNotReady",
  "Nothing to complete on this invoice": "errInvoiceComplete",
};

const PREFIXED: Array<[string, TranslationKey]> = [
  ["Product code already used by product: ", "errSkuUsed"],
  ["Barcode already used by product: ", "errBarcodeUsed"],
  ["Next invoice number must be at least ", "errNextInvoiceMin"],
  ["Focus limit reached: ", "errFocusLimit"],
  ["Customer is already on a route: ", "errOnRoute"],
];

// FastAPI validation errors arrive as a list of { loc, msg }: show them as "field: message".
export const validationText = (detail: unknown): string | null => {
  if (!Array.isArray(detail)) return null;
  const parts = detail
    .map((d) => {
      const field = Array.isArray(d?.loc) ? String(d.loc[d.loc.length - 1]) : "";
      const msg = typeof d?.msg === "string" ? d.msg.replace(/^Value error, /, "") : "";
      return msg ? (field && field !== "body" ? `${field}: ${msg}` : msg) : "";
    })
    .filter(Boolean);
  return parts.length ? serverErrorText(parts.join("; ")) : null;
};

export const localizedDetail = (detail: unknown, t: (key: TranslationKey) => string, fallback: string): string => {
  const validation = validationText(detail);
  if (validation) return validation;
  if (typeof detail !== "string" || !detail) return fallback;
  const key = KNOWN[detail];
  if (key) return t(key);
  // "<known text>: <a name>" - the name stays as it is.
  for (const [prefix, k] of PREFIXED) {
    if (detail.startsWith(prefix)) return `${t(k)}${prefix.endsWith(": ") ? ":" : ""} ${detail.slice(prefix.length)}`;
  }
  return serverErrorText(detail);
};
