"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BookOpen, History, LayoutDashboard, Library, Menu, Moon, Repeat, Settings, Sun, Target, X } from "lucide-react";
import { useApp } from "./Providers";
import type { Lang } from "@/lib/i18n";

const NAV = [
  { href: "/", key: "nav.dashboard", Icon: LayoutDashboard },
  { href: "/books", key: "nav.books", Icon: BookOpen },
  { href: "/vocabulary", key: "nav.vocabulary", Icon: Library },
  { href: "/review", key: "nav.review", Icon: Repeat },
  { href: "/practice", key: "nav.practice", Icon: Target },
  { href: "/history", key: "nav.history", Icon: History },
  { href: "/settings", key: "nav.settings", Icon: Settings },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const { t, lang, setLang, theme, setTheme } = useApp();
  const path = usePathname();
  const [open, setOpen] = useState(false);

  const nav = (
    <nav className="mt-6 flex flex-col gap-1">
      {NAV.map(({ href, key, Icon }) => {
        const active = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={() => setOpen(false)}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              active
                ? "bg-brand-600 text-white shadow"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            <Icon size={18} /> {t(key)}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen lg:flex">
      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 transform border-r border-slate-200 bg-white p-4 transition-transform dark:border-slate-800 dark:bg-slate-900 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between">
          <Link href="/" className="text-lg font-bold text-brand-600 dark:text-brand-500">📚 Vocabulary Master</Link>
          <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close"><X size={20} /></button>
        </div>
        {nav}
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/80 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
          <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Menu"><Menu size={22} /></button>
          <div className="flex-1" />
          <div className="flex items-center gap-1 rounded-xl border border-slate-300 p-0.5 dark:border-slate-700">
            {(["uz", "en", "ru"] as Lang[]).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold uppercase ${
                  lang === l ? "bg-brand-600 text-white" : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
          <button
            className="btn-ghost !px-2.5"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label={t("settings.theme")}
          >
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </header>
        <main className="mx-auto max-w-6xl animate-fadeIn p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
