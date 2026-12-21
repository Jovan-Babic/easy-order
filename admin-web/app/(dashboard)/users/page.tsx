"use client";

import { localizedDetail } from "@/lib/errors";
import Link from "next/link";
import { Field, FieldGroup, fieldInput } from "@/components/FormField";
import { useEffect, useState } from "react";
import { useSession } from "@/lib/session-provider";
import { useLanguage } from "@/lib/i18n";
import { ConfirmDialog } from "@/components/ConfirmDialog";

type Role = "superadmin" | "admin" | "operator" | "warehouse";

type User = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: Role;
  client_id: string | null;
  client_name?: string | null;
  // superadmin list only: every company of a sales rep who works for several
  clients?: { client_id: string; client_name: string; active: boolean; name?: string | null }[] | null;
  active: boolean;
  locked?: boolean;
};

type Client = { id: string; name: string };

type CreateUserForm = {
  name: string;
  email: string;
  phoneNumber: string;
  countryCode: string;
  role: Role;
  client_id: string;
};

// Result of POST /api/users: the backend generates a temporary password and
// emails it; it only comes back here when the email could not be sent.
type InviteNotice = { email: string; sent: boolean; temporaryPassword?: string | null; reset?: boolean };

type EditUserForm = {
  name: string;
  phoneNumber: string;
  countryCode: string;
  password: string;
  role: Role;
  active: "true" | "false";
};

type CountryCodeOption = {
  code: string;
  flag: string;
  label: string;
};

const DEFAULT_COUNTRY_OPTIONS: CountryCodeOption[] = [
  { code: "+381", flag: "🇷🇸", label: "Serbia" },
  { code: "+385", flag: "🇭🇷", label: "Croatia" },
  { code: "+387", flag: "🇧🇦", label: "Bosnia and Herzegovina" },
  { code: "+421", flag: "🇸🇰", label: "Slovakia" },
  { code: "+386", flag: "🇸🇮", label: "Slovenia" },
];

const COUNTRY_CODE_LOOKUP: Record<string, CountryCodeOption> = {
  "+381": { code: "+381", flag: "🇷🇸", label: "Serbia" },
  "+1": { code: "+1", flag: "🇺🇸", label: "United States" },
  "+7": { code: "+7", flag: "🇷🇺", label: "Russia" },
  "+44": { code: "+44", flag: "🇬🇧", label: "United Kingdom" },
  "+49": { code: "+49", flag: "🇩🇪", label: "Germany" },
  "+33": { code: "+33", flag: "🇫🇷", label: "France" },
  "+61": { code: "+61", flag: "🇦🇺", label: "Australia" },
  "+91": { code: "+91", flag: "🇮🇳", label: "India" },
  "+52": { code: "+52", flag: "🇲🇽", label: "Mexico" },
  "+54": { code: "+54", flag: "🇦🇷", label: "Argentina" },
  "+41": { code: "+41", flag: "🇨🇭", label: "Switzerland" },
  "+43": { code: "+43", flag: "🇦🇹", label: "Austria" },
  "+385": { code: "+385", flag: "🇭🇷", label: "Croatia" },
  "+387": { code: "+387", flag: "🇧🇦", label: "Bosnia and Herzegovina" },
  "+421": { code: "+421", flag: "🇸🇰", label: "Slovakia" },
  "+386": { code: "+386", flag: "🇸🇮", label: "Slovenia" },
};

function parseCountryCodeConfig(rawValue?: string): CountryCodeOption[] {
  const value = (rawValue || "").trim();
  if (!value) return DEFAULT_COUNTRY_OPTIONS;

  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => {
          if (typeof item === "string") {
            const normalized = item.trim();
            return COUNTRY_CODE_LOOKUP[normalized] || { code: normalized, flag: "🌍", label: normalized };
          }
          if (item && typeof item === "object" && typeof item.code === "string") {
            return {
              code: item.code,
              flag: item.flag || "🌍",
              label: item.label || item.code,
            };
          }
          return null;
        })
        .filter(Boolean) as CountryCodeOption[];
    }
  } catch {
    // fallback to CSV parsing below
  }

  const codes = value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

  if (!codes.length) return DEFAULT_COUNTRY_OPTIONS;

  return codes.map((code) => COUNTRY_CODE_LOOKUP[code] || { code, flag: "🌍", label: code });
}

const countryOptions = parseCountryCodeConfig((process as any)?.env?.NEXT_PUBLIC_COUNTRY_CODES);
const countryCodes = countryOptions.map((item) => item.code);

const formatPhone = (countryCode: string, phoneNumber: string) => {
  const cleanNumber = phoneNumber.trim();
  return cleanNumber ? `${countryCode} ${cleanNumber}` : "";
};

const emptyCreateForm: CreateUserForm = {
  name: "",
  email: "",
  phoneNumber: "",
  countryCode: "+381",
  role: "operator",
  client_id: "",
};

const emptyEditForm: EditUserForm = {
  name: "",
  phoneNumber: "",
  countryCode: "+381",
  password: "",
  role: "operator",
  active: "true",
};

export default function UsersPage() {
  const session = useSession();
  const isSuperAdmin = session.role === "superadmin";
  const hasWarehouse = session.modules.includes("warehouse");
  const { t } = useLanguage();

  const [users, setUsers] = useState<User[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<CreateUserForm>(emptyCreateForm);
  // Superadmin: show one client's users (null = not read from the URL yet, "" = all).
  const [clientFilter, setClientFilter] = useState<string | null>(null);

  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [showEditForm, setShowEditForm] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editForm, setEditForm] = useState<EditUserForm>(emptyEditForm);
  const [pendingDelete, setPendingDelete] = useState<User | null>(null);
  const [inviteNotice, setInviteNotice] = useState<InviteNotice | null>(null);
  const [listError, setListError] = useState<string | null>(null);

  // Mirrors the backend: an admin manages only operators and warehouse
  // users (and edits themselves); a superadmin manages everyone.
  const isAdminManageable = (u: User) => u.role === "operator" || u.role === "warehouse";
  const canEdit = (u: User) => isSuperAdmin || isAdminManageable(u) || u.id === session.id;
  const canDelete = (u: User) => u.id !== session.id && (isSuperAdmin || isAdminManageable(u));
  const roleLabel = (role: Role) =>
    ({
      operator: t("userRoleOperator"),
      warehouse: t("userRoleWarehouse"),
      admin: t("userRoleAdmin"),
      superadmin: t("userRoleSuperAdmin"),
    })[role];

  const parsePhone = (rawPhone: string | undefined) => {
    if (!rawPhone) return { countryCode: "+381", phoneNumber: "" };
    const matched = countryOptions.find((item) => rawPhone.startsWith(item.code));
    if (matched) {
      return {
        countryCode: matched.code,
        phoneNumber: rawPhone.replace(matched.code, "").trim().replace(/^\s+/, ""),
      };
    }
    return { countryCode: "+381", phoneNumber: rawPhone.replace(/^\+\d+\s?/, "").trim() };
  };

  const load = async () => {
    setLoading(true);
    try {
      const [uRes, cRes] = await Promise.all([
        fetch(clientFilter ? `/api/users?client_id=${encodeURIComponent(clientFilter)}` : "/api/users"),
        isSuperAdmin ? fetch("/api/clients") : Promise.resolve(null),
      ]);
      if (!uRes.ok) throw new Error();
      setUsers(await uRes.json());
      if (cRes?.ok) setClients(await cRes.json());
    } catch {
      setListError(t("loadFailed"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setClientFilter(isSuperAdmin ? new URLSearchParams(window.location.search).get("client") ?? "" : "");
  }, [isSuperAdmin]);

  useEffect(() => {
    if (clientFilter === null) return;
    load();
    // New users go to the client being looked at.
    if (clientFilter) setForm((f) => ({ ...f, client_id: clientFilter }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientFilter]);

  const closeCreateForm = () => {
    setShowForm(false);
    setError(null);
    setForm(emptyCreateForm);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const phone = formatPhone(form.countryCode, form.phoneNumber);
    if (!form.phoneNumber.trim()) {
      setError(t("phoneRequired"));
      return;
    }
    setSaving(true);
    try {
      const payload = isSuperAdmin
        ? { ...form, phone }
        : { name: form.name, email: form.email, phone, role: form.role };
      const res = await fetch("/api/users", { method: "POST", body: JSON.stringify(payload) });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(localizedDetail(body.detail, t, t("failedCreateUser")));
        return;
      }
      const created = await res.json();
      setInviteNotice({ email: created.email, sent: created.invite_sent, temporaryPassword: created.temporary_password });
      closeCreateForm();
      await load();
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (user: User) => {
    const parsedPhone = parsePhone(user.phone);
    setEditingUser(user);
    setEditError(null);
    setEditForm({
      name: user.name,
      phoneNumber: parsedPhone.phoneNumber,
      countryCode: parsedPhone.countryCode,
      password: "",
      role: user.role,
      active: user.active ? "true" : "false",
    });
    setShowEditForm(true);
  };

  const closeEdit = () => {
    setShowEditForm(false);
    setEditingUser(null);
    setEditError(null);
    setEditForm(emptyEditForm);
  };

  const submitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    setEditError(null);
    if (!editForm.phoneNumber.trim()) {
      setEditError(t("phoneRequired"));
      return;
    }

    setEditSaving(true);
    try {
      const isSelf = editingUser.id === session.id;
      const payload: Record<string, unknown> = {
        name: editForm.name,
        phone: formatPhone(editForm.countryCode, editForm.phoneNumber),
      };
      // Own status/password aren't editable here: status can't be changed on
      // yourself, and your own password goes through /change-password (which
      // keeps you logged in; a change here would end the session).
      if (!isSelf) payload.active = editForm.active === "true";
      if (!isSelf) payload.role = editForm.role;

      const res = await fetch(`/api/users/${editingUser.id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setEditError(localizedDetail(body.detail, t, t("failedUpdateUser")));
        return;
      }

      closeEdit();
      await load();
    } finally {
      setEditSaving(false);
    }
  };

  // The admin never types someone else's password: the server generates a temporary one and emails it.
  const resetPassword = async (u: { id: string; email: string }) => {
    if (!window.confirm(t("resetPasswordConfirm"))) return;
    setEditError(null);
    const res = await fetch(`/api/users/${u.id}/reset-password`, { method: "POST" });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setEditError(localizedDetail(body.detail, t, t("resetPasswordFailed")));
      return;
    }
    const out = (await res.json()) as { invite_sent: boolean; temporary_password?: string | null };
    setInviteNotice({ email: u.email, sent: out.invite_sent, temporaryPassword: out.temporary_password, reset: true });
    closeEdit();
  };

  // Ends a sign-in lockout (too many wrong passwords) at once.
  const unlock = async (u: User) => {
    setListError(null);
    const res = await fetch(`/api/users/${u.id}/unlock`, { method: "POST" });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setListError(localizedDetail(body.detail, t, t("unlockFailed")));
      return;
    }
    await load();
  };

  const remove = async () => {
    if (!pendingDelete) return;
    setListError(null);
    const res = await fetch(`/api/users/${pendingDelete.id}`, { method: "DELETE" });
    setPendingDelete(null);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setListError(localizedDetail(body.detail, t, t("deleteFailed")));
      return;
    }
    await load();
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-onSurface">{t("users")}</h1>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="rounded-md bg-brand px-4 py-2 text-sm font-bold text-onBrand"
        >
          {showForm ? t("cancel") : t("newUser")}
        </button>
      </div>

      {showForm && (
        <form onSubmit={submit} className="mb-8 grid max-w-lg gap-3 rounded-lg bg-surfaceSecondary p-6 shadow-sm">
          <Field label={t("name")}>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={fieldInput} />
          </Field>
          <Field label={t("email")}>
            <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={fieldInput} />
          </Field>
          <FieldGroup label={t("phone")}>
          <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
            <select
              value={form.countryCode}
              onChange={(e) => setForm({ ...form, countryCode: e.target.value })}
              className="rounded-md border border-border px-3 py-2"
            >
              {countryOptions.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.flag} {item.code}
                </option>
              ))}
            </select>
            <input
              required
              type="tel"
              placeholder="601234567"
              value={form.phoneNumber}
              onChange={(e) => setForm({ ...form, phoneNumber: e.target.value.replace(/[^0-9+\s-]/g, "") })}
              className="rounded-md border border-border px-3 py-2"
            />
          </div>
          </FieldGroup>
          <p className="text-sm text-muted">{t("inviteInfo")}</p>
          {isSuperAdmin ? (
            <>
              <Field label={t("role")}>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
                className={fieldInput}
              >
                <option value="operator">{t("userRoleOperator")}</option>
                {hasWarehouse && <option value="warehouse">{t("userRoleWarehouse")}</option>}
                <option value="admin">{t("userRoleAdmin")}</option>
                <option value="superadmin">{t("userRoleSuperAdmin")}</option>
              </select>
              </Field>
              {form.role !== "superadmin" && (
                <Field label={t("client")}>
                <select
                  required
                  value={form.client_id}
                  onChange={(e) => setForm({ ...form, client_id: e.target.value })}
                  className={fieldInput}
                >
                  <option value="">{t("selectClient")}</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                </Field>
              )}
            </>
          ) : (
            <>
              <Field label={t("role")}>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
                className={fieldInput}
              >
                <option value="operator">{t("userRoleOperator")}</option>
                {hasWarehouse && <option value="warehouse">{t("userRoleWarehouse")}</option>}
              </select>
              </Field>
              <p className="text-sm text-muted">{t("accountScope")}</p>
            </>
          )}

          {error && <p className="text-sm text-error">{error}</p>}

          <button
            type="submit"
            disabled={saving}
            className="mt-1 rounded-md bg-brand px-4 py-2 text-sm font-bold text-onBrand disabled:opacity-50"
          >
            {saving ? t("creating") : t("createUser")}
          </button>
        </form>
      )}

      {showEditForm && editingUser && (
        <div className="fixed inset-0 z-30 bg-black/40 p-4 sm:p-6">
          <div className="mx-auto mt-6 w-full max-w-xl rounded-2xl bg-surfaceSecondary p-6 shadow-xl sm:mt-12">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-onSurface">{t("edit")}</h2>
              <button
                onClick={closeEdit}
                className="rounded-md px-3 py-2 text-sm font-semibold text-onSurfaceSecondary hover:bg-surface"
              >
                {t("close")}
              </button>
            </div>

            <form onSubmit={submitEdit} className="grid gap-3">
              <Field label={t("name")}>
                <input required value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} className={fieldInput} />
              </Field>
              <FieldGroup label={t("phone")}>
              <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
                <select
                  value={editForm.countryCode}
                  onChange={(e) => setEditForm({ ...editForm, countryCode: e.target.value })}
                  className="rounded-md border border-border px-3 py-2"
                >
                  {countryOptions.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.flag} {item.code}
                    </option>
                  ))}
                </select>
                <input
                  required
                  type="tel"
                  placeholder="601234567"
                  value={editForm.phoneNumber}
                  onChange={(e) => setEditForm({ ...editForm, phoneNumber: e.target.value.replace(/[^0-9+\s-]/g, "") })}
                  className="rounded-md border border-border px-3 py-2"
                />
              </div>
              </FieldGroup>
              {editingUser.id === session.id ? (
                <p className="text-sm text-muted">{t("ownPasswordHint")}</p>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => resetPassword(editingUser)}
                    className="justify-self-start rounded-md border border-border px-3 py-2 text-sm font-semibold text-onSurface"
                  >
                    {t("resetPasswordButton")}
                  </button>
                  <p className="-mt-2 text-xs text-muted">{t("adminSetPasswordHint")}</p>
                </>
              )}
              {editingUser.id !== session.id && (
                <Field label={t("role")}>
                <select
                  value={editForm.role}
                  onChange={(e) => setEditForm({ ...editForm, role: e.target.value as Role })}
                  className={fieldInput}
                >
                  <option value="operator">{t("userRoleOperator")}</option>
                  {hasWarehouse && <option value="warehouse">{t("userRoleWarehouse")}</option>}
                  {isSuperAdmin && <option value="admin">{t("userRoleAdmin")}</option>}
                  {isSuperAdmin && <option value="superadmin">{t("userRoleSuperAdmin")}</option>}
                </select>
                </Field>
              )}
              {editingUser.id !== session.id && (
                <Field label={t("status")}>
                <select
                  value={editForm.active}
                  onChange={(e) => setEditForm({ ...editForm, active: e.target.value as "true" | "false" })}
                  className={fieldInput}
                >
                  <option value="true">{t("active")}</option>
                  <option value="false">{t("inactive")}</option>
                </select>
                </Field>
              )}

              {editError && <p className="text-sm text-error">{editError}</p>}

              <div className="mt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={closeEdit}
                  className="rounded-md border border-border px-4 py-2 text-sm font-semibold text-onSurfaceSecondary"
                >
                  {t("cancel")}
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="rounded-md bg-brand px-4 py-2 text-sm font-bold text-onBrand disabled:opacity-50"
                >
                  {editSaving ? t("saving") : t("saveChanges")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {inviteNotice && (
        <div
          className={`mb-6 flex items-start justify-between gap-4 rounded-lg border p-4 text-sm ${
            inviteNotice.sent ? "border-success bg-surfaceSecondary" : "border-error bg-surfaceSecondary"
          }`}
        >
          <div>
            {inviteNotice.sent ? (
              <p className="text-onSurface">
                {inviteNotice.reset ? t("resetPasswordSent") : t("inviteSentTo")} <strong>{inviteNotice.email}</strong>
              </p>
            ) : (
              <>
                {/* An existing sales rep added to this company keeps their password: nothing to hand over. */}
                {!inviteNotice.reset && !inviteNotice.temporaryPassword ? (
                  <p className="text-onSurface">{t("inviteNotSentNoPassword")}</p>
                ) : (
                  <>
                    <p className="text-onSurface">
                      {inviteNotice.reset ? <>{t("resetPasswordShow")} <strong>{inviteNotice.email}</strong>:</> : t("inviteNotSent")}
                    </p>
                    <p className="mt-2 font-mono text-base font-bold text-onSurface">{inviteNotice.temporaryPassword}</p>
                  </>
                )}
              </>
            )}
          </div>
          <button onClick={() => setInviteNotice(null)} className="font-semibold text-onSurfaceSecondary hover:underline">
            {t("close")}
          </button>
        </div>
      )}

      {listError && <p className="mb-4 text-sm text-error">{listError}</p>}

      {isSuperAdmin && (
        <select
          value={clientFilter ?? ""}
          onChange={(e) => setClientFilter(e.target.value)}
          className="mb-4 rounded-md border border-border px-3 py-2 text-sm"
        >
          <option value="">{t("allClientsFilter")}</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      )}

      {loading ? (
        <p className="text-muted">{t("loading")}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg bg-surfaceSecondary shadow-sm">
          <table className="rtable w-full text-left text-sm">
            <thead className="border-b border-border text-xs uppercase text-muted">
              <tr>
                <th className="px-4 py-3">{t("name")}</th>
                <th className="px-4 py-3">{t("email")}</th>
                <th className="px-4 py-3">{t("phone")}</th>
                <th className="px-4 py-3">{t("role")}</th>
                {isSuperAdmin && <th className="px-4 py-3">{t("client")}</th>}
                <th className="px-4 py-3">{t("status")}</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 font-semibold text-onSurface">{u.name}</td>
                  <td data-label={t("email")} className="px-4 py-3 text-onSurfaceSecondary">{u.email}</td>
                  <td data-label={t("phone")} className="px-4 py-3 text-onSurfaceSecondary">{u.phone || "-"}</td>
                  <td data-label={t("role")} className="px-4 py-3 text-onSurfaceSecondary">{roleLabel(u.role)}</td>
                  {isSuperAdmin && (
                    <td data-label={t("client")} className="px-4 py-3 text-onSurfaceSecondary">
                      {u.client_id ? (
                        <Link href={`/clients/${u.client_id}`} className="font-semibold text-brand hover:underline">
                          {u.client_name ?? u.client_id}
                        </Link>
                      ) : (
                        "-"
                      )}
                      {u.clients && u.clients.length > 1 && (
                        <p className="mt-1 text-xs text-muted">
                          {t("userOtherClients")}:{" "}
                          {u.clients.filter((c) => c.client_id !== u.client_id).map((c, i) => (
                            <span key={c.client_id}>
                              {i > 0 && ", "}
                              <Link href={`/clients/${c.client_id}`} className="hover:underline">{c.client_name}</Link>
                              {!c.active && ` (${t("inactive")})`}
                            </span>
                          ))}
                        </p>
                      )}
                    </td>
                  )}
                  <td data-label={t("status")} className="px-4 py-3">
                    <span className={u.active ? "text-success" : "text-error"}>
                      {u.active ? t("active") : t("inactive")}
                    </span>
                    {u.locked && <span className="ml-2 rounded bg-border px-2 py-0.5 text-xs font-semibold text-error">{t("accountLocked")}</span>}
                  </td>
                  <td className="px-4 py-3">
                    {u.locked && canEdit(u) && u.id !== session.id && (
                      <button onClick={() => unlock(u)} className="mr-3 font-semibold text-onSurface hover:underline">
                        {t("unlockAccount")}
                      </button>
                    )}
                    {canEdit(u) && (
                      <button onClick={() => openEdit(u)} className="mr-3 font-semibold text-brand hover:underline">
                        {t("edit")}
                      </button>
                    )}
                    {canDelete(u) && (
                      <button onClick={() => setPendingDelete(u)} className="font-semibold text-error hover:underline">
                        {t("delete")}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pendingDelete && (
        <ConfirmDialog itemName={pendingDelete.name} onCancel={() => setPendingDelete(null)} onConfirm={remove} />
      )}
    </div>
  );
}
