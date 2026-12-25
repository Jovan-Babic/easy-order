"use client";

import { useEffect } from "react";
import { useLanguage } from "@/lib/i18n";

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const { t } = useLanguage();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/40 p-4 sm:p-8">
      <div role="dialog" aria-modal="true" aria-label={title} className={`mx-auto rounded-lg bg-white shadow-xl ${wide ? "max-w-5xl" : "max-w-lg"}`}>
        <div className="flex items-center justify-between gap-4 border-b border-border px-6 py-4">
          <h2 className="text-lg font-extrabold text-onSurface">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-md border border-border px-3 py-1.5 text-sm font-semibold text-onSurfaceSecondary hover:bg-surfaceTertiary">
            {t("close")}
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}
