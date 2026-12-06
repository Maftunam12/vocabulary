"use client";
import { useCallback, useEffect, useState } from "react";
import { Check, Download, FileUp, Pencil, Plus, Search, Star, Trash2, Volume2 } from "lucide-react";
import { useApp } from "@/components/Providers";
import { LevelBadge, LevelSelect, Modal, PageTitle } from "@/components/ui";
import { api, send } from "@/lib/client";
import { speak } from "@/lib/speech";
import { STATUSES, type Word } from "@/lib/types";

interface ListRow { id: number; name: string; count: number }
interface Filters { q: string; level: string; status: string; list: string; book: string; fav: boolean; review: boolean; missing: boolean }
const EMPTY: Filters = { q: "", level: "", status: "", list: "", book: "", fav: false, review: false, missing: false };
const ipaText = (s: string) => `/${s.replace(/^[/[]+|[/\]]+$/g, "")}/`;

export default function VocabularyPage() {
  const { t } = useApp();
  const [f, setF] = useState<Filters>(EMPTY);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: Word[]; total: number; limit: number }>({ items: [], total: 0, limit: 30 });
  const [lists, setLists] = useState<ListRow[]>([]);
  const [edit, setEdit] = useState<Word | "new" | null>(null);
  const [importing, setImporting] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  // Read initial filters from the URL (?level=B1&review=1&book=3).
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    setF({ ...EMPTY, level: sp.get("level") ?? "", book: sp.get("book") ?? "", review: sp.get("review") === "1" });
    setReady(true);
  }, []);

  const loadLists = useCallback(() => api<ListRow[]>("/api/lists").then(setLists).catch(() => {}), []);
  useEffect(() => { loadLists(); }, [loadLists]);

  const load = useCallback(async () => {
    const sp = new URLSearchParams({ page: String(page) });
    if (f.q) sp.set("q", f.q);
    if (f.level) sp.set("level", f.level);
    if (f.status) sp.set("status", f.status);
    if (f.list) sp.set("list", f.list);
    if (f.book) sp.set("book", f.book);
    if (f.fav) sp.set("fav", "1");
    if (f.review) sp.set("review", "1");
    if (f.missing) sp.set("missing", "1");
    try { setData(await api(`/api/words?${sp}`)); setError(""); } catch (e) { setError((e as Error).message); }
  }, [f, page]);

  useEffect(() => {
    if (!ready) return;
    const h = setTimeout(load, 250);
    return () => clearTimeout(h);
  }, [load, ready]);

  const set = (patch: Partial<Filters>) => { setF((x) => ({ ...x, ...patch })); setPage(1); };
  const patch = async (id: number, body: Record<string, unknown>) => { await send(`/api/words/${id}`, body, "PATCH"); load(); };
  const del = async (w: Word) => {
    if (!confirm(t("vocab.confirm_delete", { word: w.headword }))) return;
    await api(`/api/words/${w.id}`, { method: "DELETE" }); load(); loadLists();
  };
  const newList = async () => {
    const name = prompt(t("vocab.new_list_prompt"));
    if (!name?.trim()) return;
    try { await send("/api/lists", { name: name.trim() }); loadLists(); } catch (e) { alert((e as Error).message); }
  };
  const delList = async () => {
    if (!f.list || !confirm(t("vocab.confirm_delete_list"))) return;
    await api(`/api/lists?id=${f.list}`, { method: "DELETE" }); set({ list: "" }); loadLists();
  };
  const addToList = async (wordId: number, listId: string) => {
    if (!listId) return;
    await send("/api/lists/items", { listId: Number(listId), wordId }); loadLists();
  };

  const pages = Math.max(1, Math.ceil(data.total / data.limit));
  return (
    <div className="space-y-4">
      <PageTitle title={t("vocab.title")} subtitle={t("vocab.count", { n: data.total })}>
        <button className="btn-primary" onClick={() => setEdit("new")}><Plus size={16} /> {t("vocab.add")}</button>
        <button className="btn-ghost" onClick={() => setImporting(true)}><FileUp size={16} /> {t("vocab.import")}</button>
        <a className="btn-ghost" href="/api/export"><Download size={16} /> {t("vocab.export")}</a>
      </PageTitle>

      <div className="card space-y-3">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input !pl-9" placeholder={t("vocab.search")} value={f.q} onChange={(e) => set({ q: e.target.value })} />
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <LevelSelect value={f.level} onChange={(v) => set({ level: v })} withNone placeholder={t("vocab.all_levels")} />
          <select className="input" value={f.status} onChange={(e) => set({ status: e.target.value })}>
            <option value="">{t("vocab.all_statuses")}</option>
            {STATUSES.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
          </select>
          <select className="input" value={f.list} onChange={(e) => set({ list: e.target.value })}>
            <option value="">{t("vocab.all_lists")}</option>
            {lists.map((l) => <option key={l.id} value={l.id}>{l.name} ({l.count})</option>)}
          </select>
          <div className="flex gap-2">
            <button className="btn-ghost flex-1" onClick={newList}><Plus size={14} /> {t("vocab.new_list")}</button>
            {f.list && <button className="btn-ghost text-red-600" onClick={delList} aria-label={t("common.delete")}><Trash2 size={14} /></button>}
          </div>
        </div>
        <div className="flex flex-wrap gap-4 text-sm">
          {([["fav", "vocab.only_fav"], ["review", "vocab.only_review"], ["missing", "vocab.only_missing"]] as const).map(([k, label]) => (
            <label key={k} className="flex items-center gap-2">
              <input type="checkbox" checked={f[k]} onChange={(e) => set({ [k]: e.target.checked } as Partial<Filters>)} /> {t(label)}
            </label>
          ))}
          {(f.book || f.q || f.level || f.status || f.list || f.fav || f.review || f.missing) && (
            <button className="text-brand-600 underline" onClick={() => { setF(EMPTY); setPage(1); }}>{t("vocab.clear")}</button>
          )}
        </div>
      </div>

      {error && <p className="text-red-600">{error}</p>}
      {data.items.length === 0 && !error && <p className="muted py-8 text-center">{t("vocab.empty")}</p>}

      <div className="space-y-3">
        {data.items.map((w) => (
          <div key={w.id} className="card">
            <div className="flex flex-wrap items-start gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-bold">{w.headword}</h3>
                  {w.part_of_speech && <span className="muted italic">{w.part_of_speech}</span>}
                  {w.ipa && <span className="muted">{ipaText(w.ipa)}</span>}
                  <button onClick={() => speak(w.headword)} aria-label="Play"><Volume2 size={16} className="text-brand-600" /></button>
                  <LevelBadge level={w.cefr_level} />
                  {w.cefr_source && <span className="muted text-xs">({t(`src.${w.cefr_source}`)})</span>}
                  <span className="badge bg-slate-100 dark:bg-slate-800">{t(`status.${w.status}`)}</span>
                  {w.needs_review === 1 && <span className="badge bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">{t("vocab.needs_review")}</span>}
                </div>
                <p className="mt-1">
                  {w.uz_translation ? <b>{w.uz_translation}</b> : <span className="text-amber-600">{t("vocab.no_translation")}</span>}
                </p>
                {w.definition && <p className="muted mt-1">{w.definition}</p>}
                {w.example && <p className="mt-1 text-sm italic">“{w.example}”</p>}
                {(w.synonyms.length > 0 || w.antonyms.length > 0) && (
                  <p className="muted mt-1">
                    {w.synonyms.length > 0 && <>≈ {w.synonyms.join(", ")} </>}
                    {w.antonyms.length > 0 && <>≠ {w.antonyms.join(", ")}</>}
                  </p>
                )}
                {w.source && <p className="muted mt-1 text-xs">📖 {w.source}</p>}
              </div>
              <div className="flex items-center gap-1">
                <button className="btn-ghost !px-2 !py-1.5" onClick={() => patch(w.id, { is_favorite: !w.is_favorite })} aria-label={t("vocab.favorite")}>
                  <Star size={16} className={w.is_favorite ? "fill-amber-400 text-amber-400" : ""} />
                </button>
                {w.needs_review === 1 && (
                  <button className="btn-ghost !px-2 !py-1.5 text-emerald-600" onClick={() => patch(w.id, { needs_review: false })} title={t("vocab.mark_reviewed")}>
                    <Check size={16} />
                  </button>
                )}
                <button className="btn-ghost !px-2 !py-1.5" onClick={() => setEdit(w)} aria-label={t("common.edit")}><Pencil size={16} /></button>
                <button className="btn-ghost !px-2 !py-1.5 text-red-600" onClick={() => del(w)} aria-label={t("common.delete")}><Trash2 size={16} /></button>
                <select className="input !w-28 !py-1.5" value="" onChange={(e) => addToList(w.id, e.target.value)}>
                  <option value="">+ {t("vocab.list")}</option>
                  {lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </div>
            </div>
          </div>
        ))}
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button className="btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>←</button>
          <span className="muted">{page} / {pages}</span>
          <button className="btn-ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}>→</button>
        </div>
      )}

      {edit && <WordForm word={edit === "new" ? null : edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
      {importing && <ImportModal onClose={() => setImporting(false)} onDone={() => { load(); }} />}
    </div>
  );
}

function WordForm({ word, onClose, onSaved }: { word: Word | null; onClose: () => void; onSaved: () => void }) {
  const { t } = useApp();
  const [v, setV] = useState({
    headword: word?.headword ?? "", uz_translation: word?.uz_translation ?? "", definition: word?.definition ?? "",
    ipa: word?.ipa ?? "", part_of_speech: word?.part_of_speech ?? "", example: word?.example ?? "",
    synonyms: word?.synonyms.join(", ") ?? "", antonyms: word?.antonyms.join(", ") ?? "", cefr_level: word?.cefr_level ?? "",
  });
  const [reviewed, setReviewed] = useState(true);
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const up = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value });
  const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setErr("");
    const body = {
      headword: v.headword, uz_translation: v.uz_translation || null, definition: v.definition || null, ipa: v.ipa || null,
      part_of_speech: v.part_of_speech || null, example: v.example || null,
      synonyms: list(v.synonyms), antonyms: list(v.antonyms), cefr_level: v.cefr_level || null,
      ...(word ? { needs_review: !reviewed } : {}),
    };
    try {
      if (word) await send(`/api/words/${word.id}`, body, "PATCH");
      else await send("/api/words", body);
      onSaved();
    } catch (e2) { setErr((e2 as Error).message); setSaving(false); }
  }

  const field = (k: keyof typeof v, label: string, area = false) => (
    <div>
      <label className="muted mb-1 block">{label}</label>
      {area ? <textarea className="input" rows={2} value={v[k]} onChange={up(k)} /> : <input className="input" value={v[k]} onChange={up(k)} />}
    </div>
  );
  return (
    <Modal title={word ? t("vocab.edit_word") : t("vocab.add")} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        {field("headword", t("f.word"))}
        {field("uz_translation", t("f.uz"))}
        {field("definition", t("f.definition"), true)}
        <div className="grid grid-cols-2 gap-3">{field("ipa", "IPA")}{field("part_of_speech", t("f.pos"))}</div>
        {field("example", t("f.example"), true)}
        <div className="grid grid-cols-2 gap-3">{field("synonyms", t("f.synonyms"))}{field("antonyms", t("f.antonyms"))}</div>
        <div>
          <label className="muted mb-1 block">{t("f.level")}</label>
          <LevelSelect value={v.cefr_level} onChange={(x) => setV({ ...v, cefr_level: x })} placeholder={t("level.none")} />
        </div>
        {word && word.needs_review === 1 && (
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} /> {t("vocab.mark_reviewed")}</label>
        )}
        {err && <p className="text-sm text-red-600">{err}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>{t("common.cancel")}</button>
          <button className="btn-primary" disabled={saving}>{t("common.save")}</button>
        </div>
      </form>
    </Modal>
  );
}

function ImportModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { t } = useApp();
  const [file, setFile] = useState<File | null>(null);
  const [overwrite, setOverwrite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [res, setRes] = useState<{ added: number; updated: number; skipped: number; problems: string[]; problemCount: number } | null>(null);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true); setErr(""); setRes(null);
    const fd = new FormData();
    fd.append("file", file);
    if (overwrite) fd.append("overwrite", "1");
    try { setRes(await api("/api/import", { method: "POST", body: fd })); onDone(); }
    catch (e2) { setErr((e2 as Error).message); }
    setBusy(false);
  }
  return (
    <Modal title={t("vocab.import")} onClose={onClose}>
      <form onSubmit={run} className="space-y-3">
        <p className="muted">{t("import.help")}</p>
        <pre className="overflow-x-auto rounded-xl bg-slate-100 p-3 text-xs dark:bg-slate-800">word,uz,ipa,level,pos,definition,example,synonyms,antonyms{"\n"}cat,mushuk,kæt,A1,noun,a small pet animal,The cat sleeps.,,</pre>
        <input type="file" accept=".csv,.tsv,.txt" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="input" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} /> {t("import.overwrite")}</label>
        {err && <p className="text-sm text-red-600">{err}</p>}
        {res && (
          <div className="rounded-xl bg-slate-100 p-3 text-sm dark:bg-slate-800">
            <p>{t("import.result", { a: res.added, u: res.updated, s: res.skipped })}</p>
            {res.problems.map((p, i) => <p key={i} className="text-amber-700 dark:text-amber-300">⚠ {p}</p>)}
            {res.problemCount > res.problems.length && <p className="muted">… +{res.problemCount - res.problems.length}</p>}
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>{t("common.close")}</button>
          <button className="btn-primary" disabled={!file || busy}>{busy ? t("common.loading") : t("vocab.import")}</button>
        </div>
      </form>
    </Modal>
  );
}
