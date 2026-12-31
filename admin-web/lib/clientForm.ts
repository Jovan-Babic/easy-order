import { ALL_MODULES } from "@/lib/modules";
import { serverErrorText } from "@/lib/serverErrors";

// Shared bits of the client (tenant) create/edit forms. The logo follows the
// "upload only on Save" rule: picking a file only makes a local preview.
export type ClientFormFields = {
  name: string;
  address: string;
  email: string;
  phone: string;
  pib: string;
  registration_number: string;
  street: string;
  city: string;
  postal_code: string;
  country: string;
  vat_payer: "" | "yes" | "no"; // "" = not stated
  bank_account: string;
  logo: string;
  invoice_prefix: string;
  invoice_numbering: "auto" | "manual";
  invoice_next_seq: string; // "" = leave the counter alone
  expiry_alert_days: string; // e.g. "30, 15, 5"
  modules: string[]; // enabled modules (see lib/modules.ts)
};

export const emptyClientFields: ClientFormFields = {
  name: "",
  address: "",
  email: "",
  phone: "",
  pib: "",
  registration_number: "",
  street: "",
  city: "",
  postal_code: "",
  country: "RS",
  vat_payer: "",
  bank_account: "",
  logo: "",
  invoice_prefix: "",
  invoice_numbering: "auto",
  invoice_next_seq: "",
  expiry_alert_days: "30, 15, 5",
  modules: [...ALL_MODULES],
};

// Uploads the picked logo; returns its URL, or throws with the backend's message.
export async function uploadLogo(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch("/api/upload-image?kind=client_logo", { method: "POST", body: formData });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(serverErrorText(typeof body.detail === "string" ? body.detail : "Image upload failed"));
  return body.url as string;
}

// Cleanup when the client write fails after its logo was uploaded.
export const deleteUploadedLogo = (url: string) =>
  fetch(`/api/upload-image?url=${encodeURIComponent(url)}`, { method: "DELETE" }).catch(() => {});

// "30, 15, 5" -> [30, 15, 5]; null (= keep the stored thresholds) when empty/invalid.
export function parseAlertDays(text: string): number[] | null {
  const days = text
    .split(/[,;\s]+/)
    .filter(Boolean)
    .map((v) => Math.trunc(Number(v)));
  return days.length && days.every((d) => Number.isInteger(d) && d >= 1 && d <= 365) ? days : null;
}

// Body for POST/PUT /clients (without the admin fields on create).
// `withModules` false for a client on a plan: its modules come from the plan.
export function clientPayload(form: ClientFormFields, logo: string, withModules = true) {
  const next = Math.trunc(Number(form.invoice_next_seq));
  return {
    name: form.name.trim(),
    address: form.address,
    email: form.email,
    phone: form.phone,
    pib: form.pib,
    registration_number: form.registration_number,
    street: form.street.trim(),
    city: form.city.trim(),
    postal_code: form.postal_code.trim(),
    country: form.country.trim().toUpperCase() || "RS",
    vat_payer: form.vat_payer === "" ? null : form.vat_payer === "yes",
    bank_account: form.bank_account,
    logo,
    invoice_prefix: form.invoice_prefix.trim().toUpperCase(),
    invoice_numbering: form.invoice_numbering,
    invoice_next_seq: form.invoice_next_seq !== "" && next >= 1 ? next : null,
    expiry_alert_days: parseAlertDays(form.expiry_alert_days),
    ...(withModules ? { modules: form.modules } : {}),
  };
}
