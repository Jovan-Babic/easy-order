"use client";

import { useState } from "react";
import { Field, fieldInput } from "@/components/FormField";
import { Modal } from "@/components/Modal";
import { useLanguage } from "@/lib/i18n";
import { invoiceError } from "@/lib/invoices";
import { Order } from "@/lib/orders";
import { useSession } from "@/lib/session-provider";

// The admin takes a shipped order back to packing (a wrong quantity went out): the invoice is stornoed, the goods return
// to stock and the next shipment makes a new invoice.
export function ReturnToPackingModal({ order, onClose, onDone }: { order: Order; onClose: () => void; onDone: () => void }) {
  const { t, lang } = useLanguage();
  const session = useSession();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${order.id}/status`, {
        method: "POST",
        body: JSON.stringify({ status: "in_progress", note: note.trim() }),
      });
      if (!res.ok) return setError(await invoiceError(res, lang, t));
      onDone();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`${t("returnToPacking")}: ${order.customer_name}`} onClose={onClose}>
      <ul className="mb-4 list-disc space-y-1 pl-5 text-sm text-onSurfaceSecondary">
        {order.invoice_number && <li>{t("returnStornoes").replace("{n}", order.invoice_number)}</li>}
        {session.modules.includes("stock") && <li>{t("returnRestocks")}</li>}
        <li>{t("returnRepack")}</li>
      </ul>
      <Field label={t("returnReason")}>
        <textarea value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} className={fieldInput} />
      </Field>
      {error && <p className="mt-3 text-sm font-semibold text-error">{error}</p>}
      <div className="mt-4 flex justify-end">
        <button type="button" disabled={busy || !note.trim()} onClick={submit} className="rounded-md bg-error px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
          {t("returnToPacking")}
        </button>
      </div>
    </Modal>
  );
}
