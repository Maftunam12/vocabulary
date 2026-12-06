"use client";
import { X } from "lucide-react";
import { useApp } from "./Providers";
import { LEVELS, type Level } from "@/lib/types";

export const LEVEL_COLORS: Record<string, string> = {
  A1: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  A2: "bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300",
  B1: "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  B2: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300",
  C1: "bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300",
  C2: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
  none: "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};
export const LEVEL_HEX: Record<string, string> = {
  A1: "#10b981", A2: "#14b8a6", B1: "#0ea5e9", B2: "#6366f1", C1: "#a855f7", C2: "#f43f5e", none: "#94a3b8",
};

export function LevelBadge({ level }: { level: Level | "none" | null }) {
  const l = level ?? "none";
  return <span className={`badge ${LEVEL_COLORS[l]}`}>{l === "none" ? "—" : l}</span>;
}

export function Bar({ value, color = "#6366f1" }: { value: number; color?: string }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: color }} />
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-xl animate-fadeIn overflow-y-auto rounded-t-2xl bg-white p-5 dark:bg-slate-900 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Level picker. The empty option forces an explicit choice, so levels are never mixed by accident. */
export function LevelSelect({
  value, onChange, withMixed = false, withNone = false, placeholder,
}: { value: string; onChange: (v: string) => void; withMixed?: boolean; withNone?: boolean; placeholder?: string }) {
  const { t } = useApp();
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {LEVELS.map((l) => <option key={l} value={l}>{t(`level.${l}`)}</option>)}
      {withNone && <option value="none">{t("level.none")}</option>}
      {withMixed && <option value="mixed">{t("level.mixed")}</option>}
    </select>
  );
}

export function PageTitle({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {subtitle && <p className="muted mt-1">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
