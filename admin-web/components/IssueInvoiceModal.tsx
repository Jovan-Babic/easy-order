"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DocumentFrame } from "@/components/DocumentFrame";
import { Field, fieldInput } from "@/components/FormField";
import { Modal } from "@/components/Modal";
import { useLanguage } from "@/lib/i18n";
import { InvoicePreview, invoiceError, invoiceProblem } from "@/lib/invoices";

const EMPTY = { delivery_date: "", due_date: "", invoice_number: "", note: "", vat_note: "" };

// The admin checks the dates, sees the invoice as it will look and issues it. A preview never takes a number.
export function IssueInvoiceModal({ orderId, onClose, onIssued }: { orderId: string; onClose: () => void; onIssued: () => void }) {
  const { t, lang } = useLanguage();
  const [form, setForm] = useState(EMPTY);
  const [preview, setPreview] = useState<InvoicePreview | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0); // an older preview that arrives late is dropped

  const body = useCallback(
    (extra: object = {}) => JSON.stringify({ ...Object.fromEntries(Object.entries(form).filter(([, v]) => v.trim())), ...extra }),
    [form]
  );

  useEffect(() => {
    const mine = ++latest.current;
    const timer = setTimeout(async () => {
      const res = await fetch(`/api/orders/${orderId}/invoice/preview`, { method: "POST", body: body() });
      if (mine !== latest.current) return;
      if (!res.ok) return setError(await invoiceError(res, lang, t));
      setError(null);
      setPreview(await res.json());
    }, 300);
    return () => clearTimeout(timer);
  }, [orderId, body, lang, t]);

  const issue = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${orderId}/invoice`, { method: "POST", body: body({ confirm_incomplete: confirmed }) });
      if (!res.ok) return setError(await invoiceError(res, lang, t));
      onIssued();
    } finally {
      setBusy(false);
    }
  };

  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const missing = preview?.missing ?? [];
  const errors = preview?.errors ?? [];
  const askVatNote = missing.includes("vat_note") || !!form.vat_note;

  return (
    <Modal title={t("issueInvoice")} onClose={onClose} wide>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t("supplyDate")}>
          <input type="date" value={form.delivery_date || preview?.delivery_date || ""} onChange={set("delivery_date")} className={fieldInput} />
        </Field>
        <Field label={t("dueDate")}>
          <input type="date" value={form.due_date || preview?.due_date || ""} onChange={set("due_date")} className={fieldInput} />
        </Field>
        {preview?.manual_numbering && (
          <Field label={t("invoiceNumber")}>
            <input value={form.invoice_number} onChange={set("invoice_number")} maxLength={40} className={fieldInput} />
          </Field>
        )}
        <Field label={t("invoiceNote")} className="sm:col-span-3">
          <input value={form.note} onChange={set("note")} maxLength={500} className={fieldInput} />
        </Field>
        {askVatNote && (
          <Field label={t("vatNote")} className="sm:col-span-3">
            <input value={form.vat_note} onChange={set("vat_note")} maxLength={300} placeholder={t("vatNoteExample")} className={fieldInput} />
          </Field>
        )}
      </div>
      {preview?.sef_hint && <p className="mt-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">{t("sefRequiredHint")}</p>}
      {missing.length > 0 && (
        <div className="mt-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <p className="font-semibold">{t("invoiceMissing")}</p>
          <ul className="list-disc pl-5">{missing.map((m) => <li key={m}>{invoiceProblem(m, lang)}</li>)}</ul>
          <label className="mt-2 flex items-center gap-2 font-semibold">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
            {t("invoiceMissingConfirm")}
          </label>
        </div>
      )}
      {errors.length > 0 && <p className="mt-4 text-sm font-semibold text-error">{errors.map((e) => invoiceProblem(e, lang)).join("; ")}</p>}
      {error && <p className="mt-4 text-sm font-semibold text-error">{error}</p>}
      <div className="my-4 flex justify-end">
        <button
          type="button"
          onClick={issue}
          disabled={busy || !preview || errors.length > 0 || (missing.length > 0 && !confirmed)}
          className="rounded-md bg-brand px-4 py-2 font-bold text-onBrand hover:opacity-90 disabled:opacity-50"
        >
          {t("issueInvoice")}
        </button>
      </div>
      {preview && <DocumentFrame html={preview.html} title={t("issueInvoice")} />}
    </Modal>
  );
}
