"use client";

import { useState } from "react";
import { Field, fieldInput } from "@/components/FormField";
import { Modal } from "@/components/Modal";
import { useLanguage } from "@/lib/i18n";
import { invoiceError } from "@/lib/invoices";
import { ClientInfo } from "@/lib/orders";

// The company's admin sets the prefix and the number the next invoice gets (or numbering by hand).
export function InvoiceNumberingModal({ client, onClose, onSaved }: { client: ClientInfo; onClose: () => void; onSaved: (c: ClientInfo) => void }) {
  const { t, lang } = useLanguage();
  const [numbering, setNumbering] = useState(client.invoice_numbering ?? "auto");
  const [prefix, setPrefix] = useState(client.invoice_prefix ?? "");
  const [next, setNext] = useState(String(client.invoice_next_seq ?? 1));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const auto = numbering === "auto";
  const valid = !auto || (prefix !== "" && Number(next) >= 1);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/my-client/invoicing", {
        method: "PUT",
        body: JSON.stringify({ invoice_numbering: numbering, invoice_prefix: prefix, invoice_next_seq: auto ? Number(next) : null }),
      });
      if (!res.ok) return setError(await invoiceError(res, lang, t));
      onSaved(await res.json());
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={t("invoiceNumbering")} onClose={onClose}>
      <div className="grid gap-4">
        <Field label={t("invoiceNumbering")}>
          <select value={numbering} onChange={(e) => setNumbering(e.target.value as "auto" | "manual")} className={fieldInput}>
            <option value="auto">{t("numberingAuto")}</option>
            <option value="manual">{t("numberingManual")}</option>
          </select>
        </Field>
        {auto ? (
          <>
            <Field label={t("invoicePrefix")}>
              <input
                value={prefix}
                maxLength={10}
                onChange={(e) => setPrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                className={fieldInput}
              />
            </Field>
            <Field label={t("nextInvoiceNumber")}>
              <input type="number" min={1} step={1} value={next} onChange={(e) => setNext(e.target.value)} className={fieldInput} />
            </Field>
            <p className="text-sm text-muted">{t("nextInvoiceHint")}</p>
            {valid && (
              <p className="text-sm text-onSurface">
                {t("nextInvoiceWillBe")} <b>{`${prefix}/${String(Math.trunc(Number(next))).padStart(4, "0")}/${new Date().getFullYear()}`}</b>
              </p>
            )}
          </>
        ) : (
          <p className="text-sm text-muted">{t("manualNumberingHint")}</p>
        )}
      </div>
      {error && <p className="mt-3 text-sm font-semibold text-error">{error}</p>}
      <div className="mt-4 flex justify-end">
        <button type="button" disabled={busy || !valid} onClick={save} className="rounded-md bg-brand px-4 py-2 text-sm font-bold text-onBrand disabled:opacity-50">
          {t("save")}
        </button>
      </div>
    </Modal>
  );
}
