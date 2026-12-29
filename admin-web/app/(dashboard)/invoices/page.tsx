"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DocumentFrame, printFrame } from "@/components/DocumentFrame";
import { EinvoiceModal } from "@/components/EinvoiceModal";
import { Field, fieldInput } from "@/components/FormField";
import { InvoiceNumberingModal } from "@/components/InvoiceNumberingModal";
import { IssueInvoiceModal } from "@/components/IssueInvoiceModal";
import { Modal } from "@/components/Modal";
import { PAGE_SIZE, Pager } from "@/components/Pager";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDate } from "@/lib/format";
import { useLanguage } from "@/lib/i18n";
import { Invoice, invoiceError, invoiceProblem } from "@/lib/invoices";
import { ClientInfo, Order, money } from "@/lib/orders";
import { STATUS_TEXT } from "@/lib/sef";
import { useSession } from "@/lib/session-provider";

const TH = "px-4 py-3";
const ACTION = "rounded-md border border-brand px-3 py-1.5 text-sm font-semibold text-brand hover:bg-brandSecondary disabled:opacity-50";
// An invoice sent to SEF is stornoed there (the SEF window), and this one follows.
const ON_SEF = ["sending", "sent", "approved", "rejected"];

export default function InvoicesPage() {
  const { t } = useLanguage();
  const session = useSession();
  const isAdmin = session.role === "admin"; // the waiting list belongs to one company
  const [tab, setTab] = useState<"issued" | "waiting">("issued");
  const [waitingCount, setWaitingCount] = useState(0);
  const [client, setClient] = useState<ClientInfo | null>(null);
  const [numbering, setNumbering] = useState(false);
  const noPrefix = !!client && client.invoice_numbering !== "manual" && !client.invoice_prefix;

  useEffect(() => {
    if (!isAdmin) return;
    fetch("/api/my-client")
      .then((r) => (r.ok ? r.json() : null))
      .then(setClient)
      .catch(() => {});
  }, [isAdmin]);

  const countWaiting = useCallback(async () => {
    if (!isAdmin) return;
    const res = await fetch("/api/invoices/waiting?limit=1");
    if (res.ok) setWaitingCount(Number(res.headers.get("X-Total-Count") ?? 0));
  }, [isAdmin]);

  useEffect(() => {
    countWaiting();
  }, [countWaiting]);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-extrabold text-onSurface">{t("invoices")}</h1>
        {client && (
          <button type="button" onClick={() => setNumbering(true)} className={ACTION}>
            {t("invoiceNumbering")}
          </button>
        )}
      </div>
      <p className="mb-6 text-sm text-muted">{session.modules.includes("warehouse") ? t("invoicesHintWarehouse") : t("invoicesHint")}</p>
      {noPrefix && (
        <p className="mb-5 rounded-md bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
          {t("noInvoicePrefix")}{" "}
          <button type="button" onClick={() => setNumbering(true)} className="underline">
            {t("setItNow")}
          </button>
        </p>
      )}
      {numbering && client && (
        <InvoiceNumberingModal
          client={client}
          onClose={() => setNumbering(false)}
          onSaved={(c) => {
            setClient(c);
            setNumbering(false);
          }}
        />
      )}
      {isAdmin && (
        <div className="mb-5 flex gap-2 border-b border-border">
          {(["issued", "waiting"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`border-b-2 px-3 py-2 text-sm font-semibold ${tab === k ? "border-brand text-brand" : "border-transparent text-onSurfaceSecondary"}`}
            >
              {k === "issued" ? t("invoicesIssued") : `${t("invoicesWaiting")}${waitingCount ? ` (${waitingCount})` : ""}`}
            </button>
          ))}
        </div>
      )}
      {tab === "issued" ? <IssuedInvoices onChanged={countWaiting} /> : <WaitingOrders onChanged={countWaiting} />}
    </div>
  );
}

// One page of a list and the number of all its rows (X-Total-Count).
function usePage<T>(url: string) {
  const [rows, setRows] = useState<T[] | null>(null);
  const [total, setTotal] = useState(0);
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);
  const load = useCallback(async () => {
    const mine = ++latest.current;
    const res = await fetch(url).catch(() => null);
    const data = res?.ok ? ((await res.json()) as T[]) : [];
    if (mine !== latest.current) return;
    setFailed(!res?.ok);
    setRows(data);
    setTotal(Number(res?.headers.get("X-Total-Count") ?? data.length));
  }, [url]);
  useEffect(() => {
    load();
  }, [load]);
  return { rows, total, failed, load };
}

function IssuedInvoices({ onChanged }: { onChanged: () => void }) {
  const { t, lang } = useLanguage();
  const session = useSession();
  const hasSef = session.modules.includes("sef");
  const [filters, setFilters] = useState({ q: "", status: "", from_date: "", to_date: "" });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<Invoice | null>(null);
  const [storno, setStorno] = useState<Invoice | null>(null);
  const [sefOrder, setSefOrder] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(0);
      setFilters((f) => (f.q === search.trim() ? f : { ...f, q: search.trim() }));
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v));
  const { rows, total, failed, load } = usePage<Invoice>(`/api/invoices?${params}&limit=${PAGE_SIZE}&skip=${page * PAGE_SIZE}`);
  const change = (key: "status" | "from_date" | "to_date") => (e: { target: { value: string } }) => {
    setPage(0);
    setFilters((f) => ({ ...f, [key]: e.target.value }));
  };

  const complete = async (inv: Invoice) => {
    let vat_note: string | undefined;
    if (inv.missing.includes("vat_note")) vat_note = window.prompt(t("vatNote"), "") ?? undefined;
    const res = await fetch(`/api/invoices/${inv.id}/complete`, { method: "POST", body: JSON.stringify({ vat_note }) });
    if (!res.ok) return setError(await invoiceError(res, lang, t));
    const left = ((await res.json()) as Invoice).missing;
    setError(left.length ? `${t("invoiceStillMissing")} ${left.map((m) => invoiceProblem(m, lang)).join("; ")}` : null);
    load();
  };

  const field = "rounded-md border border-border bg-surfaceSecondary px-3 py-1.5 text-sm";
  return (
    <>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("invoicesSearch")} aria-label={t("invoicesSearch")} className={`${field} w-64`} />
        <select value={filters.status} onChange={change("status")} aria-label={t("status")} className={field}>
          <option value="">{t("allStatuses")}</option>
          <option value="issued">{t("invoiceStatusIssued")}</option>
          <option value="storno">{t("invoiceStatusStorno")}</option>
          <option value="incomplete">{t("invoiceStatusIncomplete")}</option>
        </select>
        <label className="text-xs font-semibold text-muted">
          {t("fromDate")}
          <input type="date" value={filters.from_date} onChange={change("from_date")} className={`${field} ml-2`} />
        </label>
        <label className="text-xs font-semibold text-muted">
          {t("toDate")}
          <input type="date" value={filters.to_date} onChange={change("to_date")} className={`${field} ml-2`} />
        </label>
        <a href={`/api/invoices/export?${params}`} download="fakture.xlsx" className={`${ACTION} ml-auto`}>
          {t("exportExcel")}
        </a>
      </div>
      {error && <p className="mb-3 text-sm font-semibold text-error">{error}</p>}
      {failed && <p className="mb-3 text-sm font-semibold text-error">{t("actionFailed")}</p>}
      <div className="overflow-x-auto rounded-lg bg-surfaceSecondary shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-xs uppercase text-muted">
            <tr>
              <th className={TH}>{t("invoiceNumber")}</th>
              <th className={TH}>{t("status")}</th>
              <th className={TH}>{t("customer")}</th>
              <th className={TH}>{t("invoiceDate")}</th>
              <th className={`${TH} text-right`}>{t("subtotal")}</th>
              <th className={`${TH} text-right`}>{t("vat")}</th>
              <th className={`${TH} text-right`}>{t("grandTotal")}</th>
              <th className={`sticky-actions ${TH} text-right`}>{t("actions")}</th>
            </tr>
          </thead>
          <tbody>
            {(rows ?? []).map((inv) => {
              const live = inv.status === "issued";
              const onSef = !!inv.sef_status && ON_SEF.includes(inv.sef_status);
              return (
                <tr key={inv.id} className="border-b border-border last:border-0">
                  <td className={`${TH} whitespace-nowrap font-semibold text-onSurface ${live ? "" : "line-through"}`}>{inv.number}</td>
                  <td className={`${TH} min-w-40`}>
                    <span className={live ? "font-semibold text-brand" : "font-semibold text-error"}>{live ? t("invoiceStatusIssued") : t("invoiceStatusStorno")}</span>
                    {!live && inv.storno_reason && <span className="block text-xs text-muted">{formatDate(inv.storno_date)} · {inv.storno_reason}</span>}
                    {inv.sef_status && <span className="block text-xs text-muted">SEF: {STATUS_TEXT[inv.sef_status][lang === "en" ? 1 : 0]}</span>}
                    {live && inv.missing.length > 0 && (
                      <span className="block text-xs text-amber-800">{t("invoiceDataMissing")}: {inv.missing.map((m) => invoiceProblem(m, lang)).join("; ")}</span>
                    )}
                  </td>
                  <td className={`${TH} text-onSurface`}>
                    {inv.buyer_name}
                    {inv.buyer.pib && <span className="block text-xs text-muted">{t("taxIdPib")}: {inv.buyer.pib}</span>}
                  </td>
                  <td className={`${TH} whitespace-nowrap text-onSurfaceSecondary`}>
                    {formatDate(inv.issue_date)}
                    {inv.due_date && <span className="block text-xs text-muted">{t("dueShort")}: {formatDate(inv.due_date)}</span>}
                  </td>
                  <td className={`${TH} whitespace-nowrap text-right`}>{money(inv.subtotal)}</td>
                  <td className={`${TH} whitespace-nowrap text-right`}>{money(inv.vat)}</td>
                  <td className={`${TH} whitespace-nowrap text-right font-semibold text-onSurface`}>{money(inv.grand)}</td>
                  <td className="sticky-actions px-3 py-3">
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => setOpen(inv)} className={ACTION}>{t("openInvoice")}</button>
                      {live && inv.missing.length > 0 && !onSef && (
                        <button type="button" onClick={() => complete(inv)} title={t("completeInvoiceHint")} className={ACTION}>{t("completeInvoice")}</button>
                      )}
                      {live && hasSef && <button type="button" onClick={() => setSefOrder(inv.order_id)} className={ACTION}>{t("sefInvoice")}</button>}
                      {live && !onSef && (
                        <button type="button" onClick={() => setStorno(inv)} className="rounded-md border border-error px-3 py-1.5 text-sm font-semibold text-error hover:bg-red-50">
                          {t("stornoInvoice")}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {rows?.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-6 text-center text-muted">{t("noInvoices")}</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <Pager page={page} total={total} onPage={setPage} />

      {open && <InvoiceView invoice={open} onClose={() => setOpen(null)} />}
      {storno && (
        <StornoModal
          invoice={storno}
          onClose={() => setStorno(null)}
          onDone={() => {
            setStorno(null);
            load();
            onChanged();
          }}
        />
      )}
      {sefOrder && (
        <EinvoiceModal
          orderId={sefOrder}
          onClose={() => {
            setSefOrder(null);
            load();
            onChanged();
          }}
        />
      )}
    </>
  );
}

function InvoiceView({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) {
  const { t, lang } = useLanguage();
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    (async () => {
      const res = await fetch(`/api/invoices/${invoice.id}/document`);
      if (!res.ok) return setError(await invoiceError(res, lang, t));
      setHtml((await res.json()).html);
    })();
  }, [invoice.id, lang, t]);
  return (
    <Modal title={`${t("invoiceDoc")} ${invoice.number}`} onClose={onClose} wide>
      {error && <p className="text-sm font-semibold text-error">{error}</p>}
      {html && (
        <>
          <div className="mb-4 flex justify-end">
            <button type="button" onClick={() => printFrame(frame.current)} className="rounded-md bg-brand px-4 py-1.5 text-sm font-bold text-onBrand hover:opacity-90">
              {t("printPdf")}
            </button>
          </div>
          <DocumentFrame ref={frame} html={html} title={invoice.number} />
        </>
      )}
    </Modal>
  );
}

function StornoModal({ invoice, onClose, onDone }: { invoice: Invoice; onClose: () => void; onDone: () => void }) {
  const { t, lang } = useLanguage();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/invoices/${invoice.id}/storno`, { method: "POST", body: JSON.stringify({ reason }) });
      if (!res.ok) return setError(await invoiceError(res, lang, t));
      onDone();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title={`${t("stornoInvoice")}: ${invoice.number}`} onClose={onClose}>
      <p className="mb-4 text-sm text-onSurfaceSecondary">{t("stornoHint")}</p>
      <Field label={t("stornoReason")}>
        <textarea value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} className={fieldInput} />
      </Field>
      {error && <p className="mt-3 text-sm font-semibold text-error">{error}</p>}
      <div className="mt-4 flex justify-end">
        <button type="button" disabled={busy || !reason.trim()} onClick={submit} className="rounded-md bg-error px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
          {t("stornoInvoice")}
        </button>
      </div>
    </Modal>
  );
}

function WaitingOrders({ onChanged }: { onChanged: () => void }) {
  const { t } = useLanguage();
  const [page, setPage] = useState(0);
  const [issuing, setIssuing] = useState<string | null>(null);
  const { rows, total, failed, load } = usePage<Order>(`/api/invoices/waiting?limit=${PAGE_SIZE}&skip=${page * PAGE_SIZE}`);
  return (
    <>
      {failed && <p className="mb-3 text-sm font-semibold text-error">{t("actionFailed")}</p>}
      <div className="overflow-x-auto rounded-lg bg-surfaceSecondary shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-xs uppercase text-muted">
            <tr>
              <th className={TH}>{t("customer")}</th>
              <th className={TH}>{t("orderDate")}</th>
              <th className={TH}>{t("status")}</th>
              <th className={TH}>{t("createdBy")}</th>
              <th className={`${TH} text-right`}>{t("grandTotal")}</th>
              <th className={`sticky-actions ${TH} text-right`}>{t("actions")}</th>
            </tr>
          </thead>
          <tbody>
            {(rows ?? []).map((o) => (
              <tr key={o.id} className="border-b border-border last:border-0">
                <td className={`${TH} font-semibold text-onSurface`}>{o.customer_name}</td>
                <td className={`${TH} text-onSurfaceSecondary`}>{formatDate(o.created_at)}</td>
                <td className={TH}><StatusBadge status={o.status} /></td>
                <td className={`${TH} text-onSurfaceSecondary`}>{o.created_by_name || "—"}</td>
                <td className={`${TH} whitespace-nowrap text-right font-semibold text-onSurface`}>{money(o.totals.grand)}</td>
                <td className="sticky-actions px-3 py-3 text-right">
                  <button type="button" onClick={() => setIssuing(o.id)} className={ACTION}>{t("issueInvoice")}</button>
                </td>
              </tr>
            ))}
            {rows?.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-muted">{t("noInvoicesWaiting")}</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <Pager page={page} total={total} onPage={setPage} />
      {issuing && (
        <IssueInvoiceModal
          orderId={issuing}
          onClose={() => setIssuing(null)}
          onIssued={() => {
            setIssuing(null);
            load();
            onChanged();
          }}
        />
      )}
    </>
  );
}
