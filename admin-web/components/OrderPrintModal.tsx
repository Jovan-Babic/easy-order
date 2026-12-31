"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DocumentFrame, printFrame } from "@/components/DocumentFrame";
import { Field, fieldInput } from "@/components/FormField";
import { IssueInvoiceModal } from "@/components/IssueInvoiceModal";
import { Modal } from "@/components/Modal";
import { useLanguage } from "@/lib/i18n";
import { invoiceError } from "@/lib/invoices";
import { Order, discountPct, money } from "@/lib/orders";
import { useSession } from "@/lib/session-provider";

export type DocumentKind = "order" | "delivery" | "invoice";

const LABELS = { order: "purchaseOrder", delivery: "deliveryNote", invoice: "invoiceDoc" } as const;
const DELIVERY_FIELDS = [
  ["address", "deliveryAddress", 200],
  ["from_address", "deliveryFrom", 200],
  ["carrier", "deliveryCarrier", 200],
  ["vehicle", "deliveryVehicle", 50],
  ["driver", "deliveryDriver", 100],
  ["note", "deliveryNoteText", 300],
] as const;
type DeliveryForm = Record<(typeof DELIVERY_FIELDS)[number][0], string>;

// The documents of an order - purchase order, delivery note, invoice - as the backend makes them, ready to print.
export function OrderPrintModal({
  order: initial,
  initialMode,
  onClose,
  onChanged,
}: {
  order: Order;
  initialMode?: DocumentKind;
  onClose: () => void;
  onChanged?: () => void;
}) {
  const { t, lang } = useLanguage();
  const session = useSession();
  const [order, setOrder] = useState(initial);
  const [kind, setKind] = useState<DocumentKind>(initialMode ?? (initial.invoice_id ? "invoice" : "order"));
  const [doc, setDoc] = useState<{ kind: DocumentKind; html: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<DeliveryForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [version, setVersion] = useState(0); // reload the document after a change
  const frame = useRef<HTMLIFrameElement>(null);

  const manager = session.role === "admin" || session.role === "superadmin";
  const hasWarehouse = session.modules.includes("warehouse");
  // A client without the warehouse module works from the new order; the server has the last word.
  const direct = order.status === "new" && (session.role === "superadmin" || !hasWarehouse);
  const canIssue = manager && !order.invoice_id && (order.status === "shipped" || direct);
  const canDeliver = order.status === "in_progress" || order.status === "shipped" || direct;
  const noInvoice = kind === "invoice" && !order.invoice_id;

  useEffect(() => {
    if (noInvoice) return;
    let cancelled = false;
    (async () => {
      const res = await fetch(`/api/orders/${order.id}/documents/${kind}`);
      if (cancelled) return;
      if (!res.ok) return setError(await invoiceError(res, lang, t));
      setError(null);
      setDoc({ kind, html: (await res.json()).html });
    })();
    return () => {
      cancelled = true;
    };
  }, [order.id, kind, noInvoice, version, lang, t]);

  const reload = useCallback(async () => {
    const res = await fetch(`/api/orders/${initial.id}`);
    if (res.ok) setOrder(await res.json());
    setVersion((v) => v + 1);
    onChanged?.();
  }, [initial.id, onChanged]);

  const saveDelivery = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${order.id}/delivery`, { method: "PUT", body: JSON.stringify(form) });
      if (!res.ok) return setError(await invoiceError(res, lang, t));
      setForm(null);
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const openForm = () => {
    const saved = order.delivery ?? {};
    setForm(Object.fromEntries(DELIVERY_FIELDS.map(([key]) => [key, saved[key] ?? ""])) as DeliveryForm);
  };

  const plain = "rounded-md border border-brand px-3 py-1.5 text-sm font-semibold text-brand hover:bg-brandSecondary disabled:opacity-50";
  const ready = doc?.kind === kind && !noInvoice;

  if (issuing) {
    return (
      <IssueInvoiceModal
        orderId={order.id}
        onClose={() => setIssuing(false)}
        onIssued={async () => {
          await reload();
          setKind("invoice");
          setIssuing(false);
        }}
      />
    );
  }

  return (
    <Modal title={order.customer_name} onClose={onClose} wide>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {(["order", "delivery", "invoice"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setKind(k);
                setForm(null);
                setError(null);
              }}
              className={`rounded-md border px-3 py-1.5 text-sm font-semibold ${
                kind === k ? "border-brand bg-brandSecondary text-brand" : "border-border text-onSurfaceSecondary"
              }`}
            >
              {t(LABELS[k])}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          {kind === "delivery" && canDeliver && !form && (
            <button type="button" onClick={openForm} className={plain}>
              {direct && !order.delivery_number ? t("makeDeliveryNote") : t("deliveryData")}
            </button>
          )}
          {ready && (
            <button type="button" onClick={() => printFrame(frame.current)} className="rounded-md bg-brand px-4 py-1.5 text-sm font-bold text-onBrand hover:opacity-90">
              {t("printPdf")}
            </button>
          )}
        </div>
      </div>

      {error && <p className="mb-3 text-sm font-semibold text-error">{error}</p>}

      {kind === "delivery" && form && (
        <div className="mb-4 rounded-md border border-border p-4">
          <p className="mb-3 text-sm text-muted">{t("deliveryHint")}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {DELIVERY_FIELDS.map(([key, label, max]) => (
              <Field key={key} label={t(label)}>
                <input value={form[key]} maxLength={max} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={fieldInput} />
              </Field>
            ))}
          </div>
          <div className="mt-4 flex gap-2">
            <button type="button" disabled={saving} onClick={saveDelivery} className="rounded-md bg-brand px-4 py-2 text-sm font-bold text-onBrand disabled:opacity-50">
              {t("save")}
            </button>
            <button type="button" onClick={() => setForm(null)} className="rounded-md border border-border px-4 py-2 text-sm font-semibold text-onSurfaceSecondary">
              {t("cancel")}
            </button>
          </div>
        </div>
      )}

      {kind === "order" && <OrderPrices order={order} />}

      {noInvoice ? (
        <div className="rounded-md border border-border p-8 text-center">
          <p className="mb-4 text-onSurfaceSecondary">{canIssue ? t("invoiceNotIssued") : t("invoiceAfterShipping")}</p>
          {canIssue && (
            <button type="button" onClick={() => setIssuing(true)} className="rounded-md bg-brand px-4 py-2 font-bold text-onBrand hover:opacity-90">
              {t("issueInvoice")}
            </button>
          )}
        </div>
      ) : (
        ready && <DocumentFrame ref={frame} html={doc.html} title={t(LABELS[kind])} />
      )}
    </Modal>
  );
}

// The purchase order has no prices; whoever checks the order still needs them.
function OrderPrices({ order }: { order: Order }) {
  const { t } = useLanguage();
  const cell = "border-t border-border px-2 py-1.5 text-right";
  return (
    <details className="mb-4 rounded-md border border-border px-4 py-2 text-sm">
      <summary className="cursor-pointer font-semibold text-brand">{t("orderPrices")}</summary>
      <table className="my-2 w-full">
        <thead>
          <tr className="text-xs text-muted">
            <th className="px-2 py-1 text-left">{t("productName")}</th>
            <th className="px-2 py-1 text-right">{t("priceExclVat")}</th>
            <th className="px-2 py-1 text-right">{t("discount")}</th>
            <th className="px-2 py-1 text-right">{t("vat")}</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((i, index) => (
            <tr key={index}>
              <td className="border-t border-border px-2 py-1.5">{i.name}</td>
              <td className={cell}>{money(i.price_no_vat ?? 0)}</td>
              <td className={cell}>{discountPct(i)}%</td>
              <td className={cell}>{i.vat_rate ?? 0}%</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-right font-semibold">
        {t("dashTotalWithVat")}: {money(order.ordered_totals.grand)}
      </p>
    </details>
  );
}
