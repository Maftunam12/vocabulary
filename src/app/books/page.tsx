"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { FileText, Loader2, Trash2, Upload } from "lucide-react";
import { useApp } from "@/components/Providers";
import { LevelSelect, PageTitle } from "@/components/ui";
import { api } from "@/lib/client";
import type { Book } from "@/lib/types";

interface Summary {
  entries: number; added: number; merged: number; pages: number; format: string; withLevel: number; warnings: string[];
}

export default function BooksPage() {
  const { t } = useApp();
  const [books, setBooks] = useState<Book[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [title, setTitle] = useState("");
  const [level, setLevel] = useState("");
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(() => api<Book[]>("/api/books").then(setBooks).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  async function upload(file: File) {
    setBusy(true); setError(""); setSummary(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (title.trim()) fd.append("title", title.trim());
      if (level) fd.append("level", level);
      setSummary(await api<Summary>("/api/books", { method: "POST", body: fd }));
      setTitle("");
      load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove(b: Book) {
    if (!confirm(t("books.confirm_delete", { title: b.title }))) return;
    await api(`/api/books?id=${b.id}`, { method: "DELETE" });
    load();
  }

  return (
    <div className="space-y-6">
      <PageTitle title={t("books.title")} subtitle={t("books.subtitle")} />

      <div className="card space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="muted mb-1 block">{t("books.book_title")}</label>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("books.title_ph")} />
          </div>
          <div>
            <label className="muted mb-1 block">{t("books.book_level")}</label>
            <LevelSelect value={level} onChange={setLevel} placeholder={t("books.level_unknown")} />
          </div>
        </div>
        <p className="muted">{t("books.level_hint")}</p>

        <div
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) upload(f); }}
          onClick={() => !busy && input.current?.click()}
          className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed p-8 text-center transition ${
            drag ? "border-brand-500 bg-brand-50 dark:bg-brand-700/20" : "border-slate-300 dark:border-slate-700"
          }`}
        >
          {busy ? <Loader2 className="animate-spin" size={32} /> : <Upload size={32} />}
          <p className="font-medium">{busy ? t("books.extracting") : t("books.drop")}</p>
          <p className="muted">PDF · DOCX · TXT (≤ 80 MB)</p>
          <input ref={input} type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </div>

        {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}

        {summary && (
          <div className="rounded-xl bg-slate-100 p-4 text-sm dark:bg-slate-800">
            <p className="font-semibold">{t("books.result")}</p>
            <ul className="mt-2 grid gap-1 sm:grid-cols-2">
              <li>{t("books.r_entries", { n: summary.entries })}</li>
              <li>{t("books.r_added", { n: summary.added })}</li>
              <li>{t("books.r_merged", { n: summary.merged })}</li>
              <li>{t("books.r_pages", { n: summary.pages })}</li>
              <li>{t("books.r_levels", { n: summary.withLevel })}</li>
              <li>{t("books.r_format")}: {summary.format}</li>
            </ul>
            {summary.warnings.map((w) => (
              <p key={w} className="mt-2 text-amber-700 dark:text-amber-300">⚠ {t(`warn.${w}`)}</p>
            ))}
            {summary.entries > 0 && (
              <Link href="/vocabulary?review=1" className="btn-primary mt-3">{t("books.review_now")}</Link>
            )}
          </div>
        )}
      </div>

      <div className="space-y-3">
        {books.length === 0 && <p className="muted">{t("books.none")}</p>}
        {books.map((b) => (
          <div key={b.id} className="card flex flex-wrap items-center gap-3">
            <FileText className="text-brand-600" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{b.title}</p>
              <p className="muted">
                {b.file_type.toUpperCase()} · {b.page_count ?? "?"} {t("books.pages")} · {t("books.words", { n: b.word_count })} · {b.created_at.slice(0, 10)}
                {b.status === "error" && <span className="ml-2 text-red-600">{t("books.no_words")}</span>}
              </p>
            </div>
            <Link href={`/vocabulary?book=${b.id}`} className="btn-ghost !py-1.5">{t("nav.vocabulary")}</Link>
            <button className="btn-ghost !px-2.5 !py-1.5 text-red-600" onClick={() => remove(b)} aria-label={t("common.delete")}><Trash2 size={16} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
