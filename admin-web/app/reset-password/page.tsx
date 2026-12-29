"use client";

import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLanguage } from "@/lib/i18n";
import { localizedDetail } from "@/lib/errors";

function ResetPasswordContent() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const token = useMemo(() => searchParams.get("token") || "", [searchParams]);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!token) {
      setError(t("missingResetToken"));
      return;
    }
    // Same rule as the backend: 8+ characters with a letter and a digit.
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setError(t("passwordRules"));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t("passwordMismatch"));
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, new_password: newPassword }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(localizedDetail(body.detail, t, t("resetFailed")));
        return;
      }

      // No redirect to the portal login: this page is also where operators
      // land from the reset email, and they sign in in the mobile app.
      setMessage(t("resetPasswordSuccess"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={onSubmit} className="w-full max-w-sm rounded-lg bg-surfaceSecondary p-8 shadow-sm">
        <h1 className="mb-6 text-center text-2xl font-extrabold text-brand">{t("resetPasswordTitle")}</h1>

        <label className="mb-1 block text-sm font-semibold text-onSurfaceSecondary">{t("newPassword")}</label>
        <input
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          autoComplete="new-password"
          className="mb-4 w-full rounded-md border border-border px-3 py-2 text-onSurface outline-none focus:border-brand"
          placeholder="••••••••"
        />

        <label className="mb-1 block text-sm font-semibold text-onSurfaceSecondary">{t("confirmPassword")}</label>
        <input
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          autoComplete="new-password"
          className="mb-4 w-full rounded-md border border-border px-3 py-2 text-onSurface outline-none focus:border-brand"
          placeholder="••••••••"
        />

        {error && <p className="mb-4 text-sm text-error">{error}</p>}
        {message && <p className="mb-4 text-sm text-success">{message}</p>}

        <button
          type="submit"
          disabled={submitting || !newPassword || !confirmPassword}
          className="w-full rounded-md bg-brand py-2.5 font-bold text-onBrand disabled:opacity-50"
        >
          {submitting ? t("loading") : t("resetPassword")}
        </button>

        <div className="mt-4 text-center">
          <Link href="/login" className="text-sm font-semibold text-brand hover:underline">
            {t("backToLogin")}
          </Link>
        </div>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center px-4">
          <p className="text-sm text-onSurfaceSecondary">…</p>
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
