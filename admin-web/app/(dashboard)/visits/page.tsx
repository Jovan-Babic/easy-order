"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ModuleGate } from "@/components/ModuleGate";
import { Field, fieldInput } from "@/components/FormField";
import { localizedDetail } from "@/lib/errors";
import { useLanguage } from "@/lib/i18n";
import { formatDate } from "@/lib/format";
import {
  MONTHS, PER_MONTH, RouteStop, Visit, WEEKDAYS, WEEKDAYS_SHORT, Zone,
  addMonths, isoDate, monthGrid, parseIso, weekdayName,
} from "@/lib/visits";

type Rep = { id: string; name: string };
type Customer = { id: string; name: string; zone_id?: string | null; active?: boolean; street?: string; city?: string };
type Tab = "plan" | "zones";

// The admin's side of the visits module (PLAN_OBILASCI.md): the routes of each sales rep on a month calendar,
// and the zones the customers are grouped in. Only the admin makes routes; reps see them in the app.
export default function VisitsPage() {
  return (
    <ModuleGate module="visits">
      <VisitsTabs />
    </ModuleGate>
  );
}

function useApi() {
  const { t } = useLanguage();
  return useCallback(
    async (url: string, init?: RequestInit) => {
      const res = await fetch(url, init);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(localizedDetail(body.detail, t, t("actionFailed")));
      return body;
    },
    [t],
  );
}

const today = () => isoDate(new Date());
const btn = "rounded-md px-3 py-1.5 text-sm font-semibold disabled:opacity-50";
const primary = `${btn} bg-brand text-white hover:opacity-90`;
const secondary = `${btn} border border-border text-onSurface hover:bg-surfaceTertiary`;

function VisitsTabs() {
  const { t } = useLanguage();
  const api = useApi();
  const [tab, setTab] = useState<Tab>("plan");
  const [reps, setReps] = useState<Rep[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const loadZones = useCallback(() => api("/api/zones").then(setZones).catch(() => setZones([])), [api]);
  const loadCustomers = useCallback(
    () => api("/api/customers").then((rows: Customer[]) => setCustomers(rows.filter((c) => c.active !== false))).catch(() => setCustomers([])),
    [api],
  );

  useEffect(() => {
    api("/api/users")
      .then((users: Array<{ id: string; name: string; role: string; active?: boolean }>) =>
        setReps(users.filter((u) => u.role === "operator" && u.active !== false).map((u) => ({ id: u.id, name: u.name }))),
      )
      .catch(() => setReps([]));
    loadZones();
    loadCustomers();
  }, [api, loadZones, loadCustomers]);

  const tabs: Array<[Tab, string]> = [
    ["plan", t("visitsTabPlan")],
    ["zones", t("visitsTabZones")],
  ];
  return (
    <div>
      <h1 className="mb-4 text-2xl font-extrabold text-onSurface">{t("visitsTitle")}</h1>
      <div className="mb-5 flex flex-wrap gap-1 border-b border-border">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            data-testid={`visits-tab-${key}`}
            onClick={() => setTab(key)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${tab === key ? "border-brand text-brand" : "border-transparent text-muted hover:text-onSurface"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "plan" && <PlanTab reps={reps} zones={zones} customers={customers} />}
      {tab === "zones" && <ZonesTab zones={zones} customers={customers} reload={() => Promise.all([loadZones(), loadCustomers()])} />}
    </div>
  );
}

// ---------------------------------------------------------------- calendar

type DayMark = { total: number; done: number };

function MonthCalendar({
  month, onMonth, selected, onSelect, marks, minDate,
}: {
  month: string;
  onMonth: (m: string) => void;
  selected: string | null;
  onSelect: (d: string) => void;
  marks?: Record<string, DayMark>;
  minDate?: string;
}) {
  const { lang } = useLanguage();
  const days = monthGrid(month);
  const current = month.slice(0, 7);
  const now = today();
  return (
    <div className="w-full max-w-md rounded-lg bg-surfaceSecondary p-4 shadow-sm" data-testid="visits-calendar">
      <div className="mb-3 flex items-center justify-between">
        <button type="button" className={secondary} onClick={() => onMonth(addMonths(month, -1))} aria-label="prev">←</button>
        <p className="font-bold text-onSurface">
          {MONTHS[lang][parseIso(`${current}-01`).getMonth()]} {current.slice(0, 4)}
        </p>
        <button type="button" className={secondary} onClick={() => onMonth(addMonths(month, 1))} aria-label="next">→</button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted">
        {WEEKDAYS_SHORT[lang].map((d) => (
          <div key={d} className="py-1">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((d) => {
          const inMonth = d.slice(0, 7) === current;
          const disabled = !!minDate && d < minDate;
          const mark = marks?.[d];
          const isSel = d === selected;
          const allDone = mark && mark.total > 0 && mark.done === mark.total;
          return (
            <button
              key={d}
              type="button"
              disabled={disabled}
              data-testid={`cal-${d}`}
              onClick={() => onSelect(d)}
              className={`flex h-14 flex-col items-center justify-start rounded-md border pt-1 text-sm disabled:cursor-not-allowed disabled:opacity-30 ${
                isSel ? "border-brand bg-brand text-white" : d === now ? "border-brand text-onSurface" : "border-transparent hover:bg-surfaceTertiary"
              } ${inMonth ? "" : "opacity-40"}`}
            >
              <span className="font-semibold">{Number(d.slice(8))}</span>
              {mark && mark.total > 0 && (
                <span
                  className={`mt-1 rounded-full px-1.5 text-[11px] font-bold ${
                    isSel ? "bg-white/25 text-white" : allDone ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {mark.done}/{mark.total}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- plan

function PlanTab({ reps, zones, customers }: { reps: Rep[]; zones: Zone[]; customers: Customer[] }) {
  const { t, lang } = useLanguage();
  const api = useApi();
  const [repId, setRepId] = useState("");
  const [month, setMonth] = useState(today());
  const [day, setDay] = useState<string | null>(today());
  const [visits, setVisits] = useState<Visit[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const grid = useMemo(() => monthGrid(month), [month]);
  const load = useCallback(async () => {
    if (!repId) return setVisits([]);
    try {
      setVisits(await api(`/api/visits/plan?from=${grid[0]}&to=${grid[grid.length - 1]}&user_id=${repId}`));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [api, repId, grid]);
  useEffect(() => {
    load();
  }, [load]);

  const marks = useMemo(() => {
    const out: Record<string, DayMark> = {};
    for (const v of visits) {
      const m = (out[v.date] ??= { total: 0, done: 0 });
      m.total += 1;
      if (v.status === "done") m.done += 1;
    }
    return out;
  }, [visits]);
  const inMonth = visits.filter((v) => v.date.slice(0, 7) === month.slice(0, 7));
  const monthDone = inMonth.filter((v) => v.status === "done").length;
  const monthSkipped = inMonth.filter((v) => v.status === "skipped").length;
  const dayVisits = visits.filter((v) => v.date === day);
  const dayDone = dayVisits.filter((v) => v.status === "done").length;

  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    setNotice(null);
    try {
      await fn();
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const setFrequency = (v: Visit, perMonth: number) =>
    run(() => api(`/api/visits/routes/${v.route_stop_id}`, { method: "PUT", body: JSON.stringify({ per_month: perMonth }) }));
  const removeFromRoute = (v: Visit) => {
    if (!window.confirm(t("visitsRemoveFromRouteConfirm").replace("{name}", v.customer_name))) return;
    run(() => api(`/api/visits/routes/${v.route_stop_id}`, { method: "DELETE" }));
  };

  const statusBadge = (v: Visit) => {
    const cls = v.status === "done" ? "bg-green-100 text-green-800" : v.status === "skipped" ? "bg-red-100 text-red-800" : "bg-surfaceTertiary text-onSurface";
    const label = v.status === "done" ? t("visitStatusDone") : v.status === "skipped" ? t("visitStatusSkipped") : t("visitStatusPlanned");
    return <span className={`rounded px-2 py-0.5 text-xs font-bold ${cls}`}>{label}</span>;
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-72">
          <Field label={t("visitsRep")}>
            <select className={fieldInput} value={repId} data-testid="visits-rep" onChange={(e) => setRepId(e.target.value)}>
              <option value="">{t("visitsPickRep")}</option>
              {reps.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </Field>
        </div>
        <button type="button" className={`${primary} ml-auto flex items-center gap-2`} data-testid="visits-create-route" onClick={() => setCreating(true)}>
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-base leading-none text-brand">+</span>
          {t("visitsCreateRoute")}
        </button>
      </div>
      {reps.length === 0 && <p className="text-sm text-muted">{t("visitsNoReps")}</p>}
      {error && <p className="mb-3 text-sm text-error">{error}</p>}
      {notice && <p className="mb-3 text-sm text-brand">{notice}</p>}

      {repId && (
        <>
          <p className="mb-3 text-sm font-semibold text-onSurface" data-testid="visits-month-summary">
            {t("visitsMonthSummary")
              .replace("{done}", String(monthDone))
              .replace("{total}", String(inMonth.length))
              .replace("{skipped}", String(monthSkipped))}
          </p>
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
            <MonthCalendar month={month} onMonth={setMonth} selected={day} onSelect={setDay} marks={marks} />
            <div className="min-w-0 flex-1 rounded-lg bg-surfaceSecondary p-4 shadow-sm" data-testid="visits-day">
              {!day ? (
                <p className="text-sm text-muted">{t("visitsPickDay")}</p>
              ) : (
                <>
                  <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-lg font-bold text-onSurface">
                      {weekdayName(day, lang)}, {formatDate(day)}
                    </h2>
                    {dayVisits.length > 0 && (
                      <p className="text-sm text-muted">
                        {t("visitsDaySummary").replace("{done}", String(dayDone)).replace("{total}", String(dayVisits.length))}
                      </p>
                    )}
                  </div>
                  {dayVisits.length === 0 ? (
                    <p className="text-sm text-muted">{t("visitsDayEmpty")}</p>
                  ) : (
                    <ul className="divide-y divide-border">
                      {dayVisits.map((v) => (
                        <li key={v.id} className="flex flex-wrap items-center gap-3 py-3">
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-onSurface">{v.customer_name}</p>
                            <p className="text-xs text-muted">
                              {[v.zone_name, [v.street, v.city].filter(Boolean).join(", ")].filter(Boolean).join(" · ") || "-"}
                            </p>
                            {v.note && <p className="mt-1 text-xs text-onSurfaceSecondary">{t("visitsNote")}: {v.note}</p>}
                          </div>
                          {statusBadge(v)}
                          {v.route_stop_id && (
                            <>
                              <select
                                className="rounded-md border border-border bg-surfaceSecondary px-2 py-1 text-sm"
                                value={v.per_month ?? 4}
                                aria-label={t("visitsFrequency")}
                                onChange={(e) => setFrequency(v, Number(e.target.value))}
                              >
                                {PER_MONTH.map((n) => (
                                  <option key={n} value={n}>{t("visitsPerMonth").replace("{n}", String(n))}</option>
                                ))}
                              </select>
                              <button type="button" className="text-sm font-semibold text-error hover:underline" onClick={() => removeFromRoute(v)}>
                                {t("visitsRemoveFromRoute")}
                              </button>
                            </>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </div>
          </div>
        </>
      )}

      {creating && (
        <RouteDialog
          reps={reps}
          zones={zones}
          customers={customers}
          initialRep={repId}
          initialDay={day && day >= today() ? day : today()}
          onClose={() => setCreating(false)}
          onSaved={(rep, first, n) => {
            setCreating(false);
            setRepId(rep);
            setMonth(first);
            setDay(first);
            setNotice(t("visitsRouteSaved").replace("{n}", String(n)));
            if (rep === repId) load();
          }}
        />
      )}
    </div>
  );
}

function RouteDialog({
  reps, zones, customers, initialRep, initialDay, onClose, onSaved,
}: {
  reps: Rep[];
  zones: Zone[];
  customers: Customer[];
  initialRep: string;
  initialDay: string;
  onClose: () => void;
  onSaved: (rep: string, firstDay: string, count: number) => void;
}) {
  const { t, lang } = useLanguage();
  const api = useApi();
  const [repId, setRepId] = useState(initialRep);
  const [month, setMonth] = useState(initialDay);
  const [day, setDay] = useState<string | null>(initialDay);
  const [step, setStep] = useState<"day" | "customers">("day");
  const [zoneId, setZoneId] = useState("");
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<Record<string, number>>({}); // customer id -> visits a month
  const [stops, setStops] = useState<RouteStop[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api("/api/visits/routes").then(setStops).catch(() => setStops([]));
  }, [api]);
  const onRoute = useMemo(() => new Map(stops.map((s) => [s.customer_id, s])), [stops]);
  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .filter((c) => (zoneId === "" ? true : zoneId === "none" ? !c.zone_id : c.zone_id === zoneId))
      .filter((c) => !q || c.name.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [customers, zoneId, search]);
  const count = Object.keys(picked).length;
  const repName = reps.find((r) => r.id === repId)?.name ?? "";

  const save = async () => {
    if (!day) return;
    setBusy(true);
    setError(null);
    try {
      const items = Object.entries(picked).map(([customer_id, per_month]) => ({ customer_id, per_month }));
      await api("/api/visits/routes", { method: "POST", body: JSON.stringify({ user_id: repId, date: day, items }) });
      onSaved(repId, day, items.length);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="max-h-full w-full max-w-2xl overflow-y-auto rounded-lg bg-surfaceSecondary p-6 shadow-xl" onClick={(e) => e.stopPropagation()} data-testid="route-dialog">
        <h2 className="mb-4 text-lg font-extrabold text-onSurface">{t("visitsCreateRoute")}</h2>
        {step === "day" ? (
          <div className="space-y-4">
            <p className="text-sm text-muted">{t("visitsRouteDayHint")}</p>
            <Field label={t("visitsRep")}>
              <select className={fieldInput} value={repId} data-testid="route-rep" onChange={(e) => setRepId(e.target.value)}>
                <option value="">{t("visitsPickRep")}</option>
                {reps.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            </Field>
            <MonthCalendar month={month} onMonth={setMonth} selected={day} onSelect={setDay} minDate={today()} />
            <div className="flex justify-end gap-2">
              <button type="button" className={secondary} onClick={onClose}>{t("cancel")}</button>
              <button type="button" className={primary} disabled={!repId || !day} data-testid="route-start" onClick={() => setStep("customers")}>
                {t("visitsRouteStart")}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="font-semibold text-onSurface">
              {t("visitsRouteFor").replace("{rep}", repName).replace("{date}", formatDate(day)).replace("{weekday}", day ? weekdayName(day, lang) : "")}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("visitsRouteZone")}>
                <select className={fieldInput} value={zoneId} data-testid="route-zone" onChange={(e) => setZoneId(e.target.value)}>
                  <option value="">{t("visitsAllZones")}</option>
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>{z.name}</option>
                  ))}
                  <option value="none">{t("visitNoZone")}</option>
                </select>
              </Field>
              <Field label={t("visitsRouteSearch")}>
                <input className={fieldInput} value={search} onChange={(e) => setSearch(e.target.value)} />
              </Field>
            </div>
            <p className="text-xs text-muted">{t("visitsPerMonthHint")}</p>
            <ul className="max-h-80 divide-y divide-border overflow-y-auto rounded-md border border-border">
              {list.length === 0 && <li className="p-3 text-sm text-muted">{t("visitsNoCustomersHere")}</li>}
              {list.map((c) => {
                const taken = onRoute.get(c.id);
                const checked = c.id in picked;
                return (
                  <li key={c.id} className={`flex items-center gap-3 px-3 py-2 ${taken ? "opacity-60" : ""}`}>
                    <input
                      type="checkbox"
                      disabled={!!taken}
                      checked={checked}
                      data-testid={`route-pick-${c.id}`}
                      onChange={(e) =>
                        setPicked((p) => {
                          const next = { ...p };
                          if (e.target.checked) next[c.id] = 4;
                          else delete next[c.id];
                          return next;
                        })
                      }
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-onSurface">{c.name}</p>
                      <p className="text-xs text-muted">
                        {taken
                          ? t("visitsOnRoute").replace("{name}", taken.user_name).replace("{weekday}", WEEKDAYS[lang][taken.weekday])
                          : [c.street, c.city].filter(Boolean).join(", ")}
                      </p>
                    </div>
                    {checked && (
                      <select
                        className="rounded-md border border-border bg-surfaceSecondary px-2 py-1 text-sm"
                        value={picked[c.id]}
                        aria-label={t("visitsFrequency")}
                        onChange={(e) => setPicked((p) => ({ ...p, [c.id]: Number(e.target.value) }))}
                      >
                        {PER_MONTH.map((n) => (
                          <option key={n} value={n}>{t("visitsPerMonth").replace("{n}", String(n))}</option>
                        ))}
                      </select>
                    )}
                  </li>
                );
              })}
            </ul>
            {error && <p className="text-sm text-error">{error}</p>}
            <div className="flex justify-between gap-2">
              <button type="button" className={secondary} onClick={() => setStep("day")}>{t("visitsBack")}</button>
              <div className="flex gap-2">
                <button type="button" className={secondary} onClick={onClose}>{t("cancel")}</button>
                <button type="button" className={primary} disabled={busy || count === 0} data-testid="route-save" onClick={save}>
                  {t("visitsRouteSave").replace("{n}", String(count))}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- zones

function ZonesTab({ zones, customers, reload }: { zones: Zone[]; customers: Customer[]; reload: () => Promise<unknown> }) {
  const { t } = useLanguage();
  const api = useApi();
  const [selected, setSelected] = useState<string | null>(null);
  const [newName, setNewName] = useState<string | null>(null);
  const [rename, setRename] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const zone = zones.find((z) => z.id === selected) ?? null;
  const zoneName = useMemo(() => new Map(zones.map((z) => [z.id, z.name])), [zones]);
  const members = customers.filter((c) => c.zone_id === selected).sort((a, b) => a.name.localeCompare(b.name));
  const candidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .filter((c) => c.zone_id !== selected && (!q || c.name.toLowerCase().includes(q)))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [customers, selected, search]);

  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      await reload();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const create = () =>
    run(async () => {
      const z = await api("/api/zones", { method: "POST", body: JSON.stringify({ name: newName }) });
      setNewName(null);
      setSelected(z.id);
      setAdding(true);
    });
  const saveName = () =>
    run(async () => {
      if (!zone) return;
      await api(`/api/zones/${zone.id}`, { method: "PUT", body: JSON.stringify({ name: rename, active: zone.active }) });
      setRename(null);
    });
  const remove = () => {
    if (!zone || !window.confirm(t("visitsZoneDeleteConfirm").replace("{name}", zone.name))) return;
    run(async () => {
      await api(`/api/zones/${zone.id}`, { method: "DELETE" });
      setSelected(null);
    });
  };
  const members_ = (body: { add?: string[]; remove?: string[] }) =>
    run(() => api(`/api/zones/${selected}/customers`, { method: "PUT", body: JSON.stringify(body) }));

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <div className="w-full space-y-2 lg:w-72" data-testid="zones-list">
        <button type="button" className={`${primary} flex w-full items-center justify-center gap-2`} data-testid="zone-create" onClick={() => setNewName("")}>
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-base leading-none text-brand">+</span>
          {t("visitsCreateZone")}
        </button>
        {newName !== null && (
          <div className="space-y-2 rounded-lg bg-surfaceSecondary p-3 shadow-sm">
            <Field label={t("visitsZoneName")}>
              <input className={fieldInput} value={newName} autoFocus data-testid="zone-name" onChange={(e) => setNewName(e.target.value)} />
            </Field>
            <div className="flex justify-end gap-2">
              <button type="button" className={secondary} onClick={() => setNewName(null)}>{t("cancel")}</button>
              <button type="button" className={primary} disabled={!newName.trim()} data-testid="zone-save" onClick={create}>{t("save")}</button>
            </div>
          </div>
        )}
        {zones.length === 0 && <p className="text-sm text-muted">{t("visitsNoZones")}</p>}
        {zones.map((z) => (
          <button
            key={z.id}
            type="button"
            onClick={() => {
              setSelected(z.id);
              setAdding(false);
              setRename(null);
            }}
            className={`flex w-full items-center justify-between rounded-lg px-4 py-3 text-left shadow-sm ${
              z.id === selected ? "bg-brand text-white" : "bg-surfaceSecondary text-onSurface hover:bg-surfaceTertiary"
            }`}
          >
            <span className="font-semibold">{z.name}</span>
            <span className={`text-xs ${z.id === selected ? "text-white/80" : "text-muted"}`}>
              {t("visitsZoneCustomers").replace("{n}", String(z.customer_count))}
            </span>
          </button>
        ))}
      </div>

      <div className="min-w-0 flex-1 rounded-lg bg-surfaceSecondary p-4 shadow-sm" data-testid="zone-detail">
        {error && <p className="mb-3 text-sm text-error">{error}</p>}
        {!zone ? (
          <p className="text-sm text-muted">{t("visitsZonePick")}</p>
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {rename === null ? (
                <h2 className="mr-auto text-lg font-bold text-onSurface">{zone.name}</h2>
              ) : (
                <div className="mr-auto flex gap-2">
                  <input className={fieldInput} value={rename} onChange={(e) => setRename(e.target.value)} />
                  <button type="button" className={primary} disabled={!rename.trim()} onClick={saveName}>{t("save")}</button>
                </div>
              )}
              <button type="button" className={secondary} data-testid="zone-add-customers" onClick={() => { setAdding(!adding); setPicked(new Set()); setSearch(""); }}>
                {t("visitsZoneAddCustomers")}
              </button>
              <button type="button" className={secondary} onClick={() => setRename(rename === null ? zone.name : null)}>{t("visitsZoneRename")}</button>
              <button type="button" className={`${btn} border border-error text-error hover:bg-red-50`} data-testid="zone-delete" onClick={remove}>
                {t("visitsZoneDelete")}
              </button>
            </div>

            {adding && (
              <div className="mb-5 space-y-2 rounded-md border border-border p-3" data-testid="zone-add-panel">
                <Field label={t("visitsRouteSearch")}>
                  <input className={fieldInput} value={search} onChange={(e) => setSearch(e.target.value)} />
                </Field>
                <ul className="max-h-64 divide-y divide-border overflow-y-auto">
                  {candidates.length === 0 && <li className="py-2 text-sm text-muted">{t("visitsNoCustomersHere")}</li>}
                  {candidates.map((c) => (
                    <li key={c.id} className="flex items-center gap-3 py-2">
                      <input
                        type="checkbox"
                        checked={picked.has(c.id)}
                        data-testid={`zone-pick-${c.id}`}
                        onChange={(e) =>
                          setPicked((p) => {
                            const next = new Set(p);
                            if (e.target.checked) next.add(c.id);
                            else next.delete(c.id);
                            return next;
                          })
                        }
                      />
                      <span className="flex-1 text-sm text-onSurface">{c.name}</span>
                      {c.zone_id && <span className="text-xs text-muted">{t("visitsInZone").replace("{name}", zoneName.get(c.zone_id) ?? "")}</span>}
                    </li>
                  ))}
                </ul>
                <div className="flex justify-end">
                  <button
                    type="button"
                    className={primary}
                    disabled={picked.size === 0}
                    data-testid="zone-add-selected"
                    onClick={() =>
                      members_({ add: [...picked] }).then(() => {
                        setPicked(new Set());
                        setAdding(false);
                      })
                    }
                  >
                    {t("visitsZoneAddSelected").replace("{n}", String(picked.size))}
                  </button>
                </div>
              </div>
            )}

            {members.length === 0 ? (
              <p className="text-sm text-muted">{t("visitsZoneEmpty")}</p>
            ) : (
              <ul className="divide-y divide-border">
                {members.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-onSurface">{c.name}</p>
                      <p className="text-xs text-muted">{[c.street, c.city].filter(Boolean).join(", ") || "-"}</p>
                    </div>
                    <button type="button" className="text-sm font-semibold text-error hover:underline" onClick={() => members_({ remove: [c.id] })}>
                      {t("visitsZoneRemoveCustomer")}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
