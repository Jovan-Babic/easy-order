import { ApiError } from "@/src/api";
import table from "@/src/utils/serverErrors.json";

// Backend errors come in English; this shows them in Serbian. The texts are in serverErrors.json, the same file in
// admin-web/lib and frontend/src/utils (backend/tests/test_error_texts.py checks both, and that no error is missing).
let current: "sr" | "en" = "sr";

/** Called by the language provider. */
export function setErrorLang(lang: "sr" | "en") {
  current = lang;
}

// {0}, {1} in the English text stand for a name or a number.
const compiled = Object.entries(table.messages)
  .map(([en, sr]) => ({ re: new RegExp(`^${en.replace(/[.*+?^$()|[\]\\/]/g, "\\$&").replace(/\{\d\}/g, "(.+?)")}$`), sr, holes: (en.match(/\{\d\}/g) ?? []).length }))
  .sort((a, b) => a.holes - b.holes); // an exact text wins over a pattern

const translate = (text: string): string | null => {
  for (const { re, sr } of compiled) {
    const m = re.exec(text);
    if (m) return sr.replace(/\{(\d)\}/g, (_, n) => m[Number(n) + 1]);
  }
  return null;
};

/** The backend's (English) error text in the screen language; an unknown text stays as it is. */
export function serverErrorText(detail: string): string {
  if (current !== "sr") return detail;
  // validation errors: "field: message; field: message"
  const parts = detail.split("; ").map((part) => ({ part, m: /^(\w+): (.+)$/.exec(part) }));
  const list = parts.every((p) => p.m);
  const whole = list && parts.length > 1 ? null : translate(detail);
  if (whole) return whole;
  if (!list) return detail;
  return parts
    .map(({ m }) => {
      const [, field, message] = m!;
      return `${(table.fields as Record<string, string>)[field] ?? field}: ${translate(message) ?? message}`;
    })
    .join("; ");
}

/** Text of a failed call for the user: the backend's reason, or `offline` when it was not reached at all. */
export const errorText = (e: unknown, offline: string): string => (e instanceof ApiError ? serverErrorText(e.detail) : offline);
