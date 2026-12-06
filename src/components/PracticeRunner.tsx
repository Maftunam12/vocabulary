"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Turtle, Volume2, X } from "lucide-react";
import { useApp } from "./Providers";
import { Bar } from "./ui";
import { api, send, type ApiError } from "@/lib/client";
import { blankFor, checkSentence, isSpellingCorrect, isTranslationCorrect, norm, shuffle } from "@/lib/check";
import { speak, speechSupported } from "@/lib/speech";
import type { Word } from "@/lib/types";

export type Mode = "mc" | "translate" | "spell" | "blank" | "match" | "listen" | "sentence" | "mix";
type QType = Exclude<Mode, "mix">;
interface Q { type: QType; word: Word; options?: string[]; blank?: { text: string; answers: string[] }; group?: Word[] }
interface Feedback { correct: boolean; notes?: string[]; matchScore?: string }

const hasUz = (w: Word) => !!w.uz_translation?.trim();

function build(mode: Mode, words: Word[], pool: string[]): Q[] {
  const make = (type: QType, w: Word): Q | null => {
    switch (type) {
      case "mc": {
        if (!hasUz(w)) return null;
        const correct = w.uz_translation!.trim();
        const wrong = shuffle(pool.filter((p) => norm(p) !== norm(correct))).slice(0, 3);
        return wrong.length < 3 ? null : { type, word: w, options: shuffle([correct, ...wrong]) };
      }
      case "translate": case "spell": return hasUz(w) ? { type, word: w } : null;
      case "blank": { const b = blankFor(w.example, w.headword); return b ? { type, word: w, blank: b } : null; }
      case "listen": return speechSupported() ? { type, word: w } : null;
      case "sentence": return { type, word: w };
      default: return null;
    }
  };
  if (mode === "match") {
    const ws = words.filter(hasUz);
    const groups: Word[][] = [];
    for (let i = 0; i < ws.length; i += 5) groups.push(ws.slice(i, i + 5));
    if (groups.length > 1 && groups[groups.length - 1].length < 3) groups[groups.length - 2].push(...groups.pop()!);
    return groups.filter((g) => g.length >= 3).map((g) => ({ type: "match" as const, word: g[0], group: g }));
  }
  if (mode === "mix") {
    const types: QType[] = ["mc", "translate", "spell", "blank", "listen", "sentence"];
    return words.map((w) => shuffle(types).map((tp) => make(tp, w)).find(Boolean) ?? null).filter(Boolean) as Q[];
  }
  return words.map((w) => make(mode, w)).filter(Boolean) as Q[];
}

export function PracticeRunner(props: { mode: Mode; level: string; count: number; source: "any" | "due"; onExit: () => void; onRestart?: () => void }) {
  const { t } = useApp();
  const { mode, level, count, source, onExit, onRestart } = props;
  const [state, setState] = useState<"loading" | "error" | "run" | "done">("loading");
  const [errMsg, setErrMsg] = useState("");
  const [sessionId, setSessionId] = useState(0);
  const [queue, setQueue] = useState<Q[]>([]);
  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState("");
  const [fb, setFb] = useState<Feedback | null>(null);
  const [picked, setPicked] = useState("");
  const [score, setScore] = useState({ correct: 0, total: 0 });
  const [missed, setMissed] = useState<Word[]>([]);
  const requeued = useRef(new Set<number>());
  const nextBtn = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const r = await send<{ sessionId: number; words: Word[]; pool: string[] }>("/api/practice/start", { mode, level, count, source });
        const qs = build(mode, r.words, r.pool);
        if (!alive) return;
        if (!qs.length) { setErrMsg(t("err.not_enough")); setState("error"); return; }
        setSessionId(r.sessionId); setQueue(qs); setState("run");
      } catch (e) {
        if (!alive) return;
        setErrMsg((e as ApiError).code === "no_words" ? t("err.no_words") : (e as Error).message);
        setState("error");
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const q = queue[idx];
  useEffect(() => {
    if (state !== "run" || !q) return;
    setInput(""); setFb(null); setPicked("");
    if (q.type === "listen") speak(q.word.headword);
    setTimeout(() => inputRef.current?.focus(), 50);
  }, [idx, state, q]);
  useEffect(() => { if (fb) nextBtn.current?.focus(); }, [fb]);

  function record(word: Word, type: string, answer: string, correct: boolean) {
    send("/api/practice/answer", { sessionId, wordId: word.id, type, answer, correct }).catch(() => {});
    setScore((s) => ({ correct: s.correct + (correct ? 1 : 0), total: s.total + 1 }));
    if (!correct) setMissed((m) => (m.some((x) => x.id === word.id) ? m : [...m, word]));
  }

  function answer(correct: boolean, given: string, notes?: string[]) {
    record(q.word, q.type, given, correct);
    if (!correct && !requeued.current.has(q.word.id) && q.type !== "match") {
      requeued.current.add(q.word.id); // wrong answers come back once later in the same session
      setQueue((qs) => [...qs, { ...q }]);
    }
    setFb({ correct, notes });
  }

  function submit() {
    if (!q || !input.trim()) return;
    const w = q.word;
    switch (q.type) {
      case "translate": return answer(isTranslationCorrect(input, w.uz_translation!), input);
      case "spell": case "listen": return answer(isSpellingCorrect(input, w.headword), input);
      case "blank": return answer(q.blank!.answers.some((a) => norm(a) === norm(input)), input);
      case "sentence": { const r = checkSentence(input, w.headword, w.example); return answer(r.ok, input, r.notes); }
    }
  }

  function next() {
    if (idx + 1 >= queue.length) {
      send("/api/practice/finish", { sessionId }).catch(() => {});
      setState("done");
    } else setIdx(idx + 1);
  }

  const explain = (w: Word) => (
    <div className="mt-3 space-y-1 rounded-xl bg-slate-100 p-3 text-sm dark:bg-slate-800">
      <p><b>{w.headword}</b>{w.ipa && <> /{w.ipa.replace(/^[/[]+|[/\]]+$/g, "")}/</>}{w.part_of_speech && <i> · {w.part_of_speech}</i>}{w.uz_translation && <> = <b>{w.uz_translation}</b></>}</p>
      {w.definition && <p className="muted">{w.definition}</p>}
      {w.example && <p className="italic">“{w.example}”</p>}
    </div>
  );

  if (state === "loading") return <p className="muted">{t("common.loading")}</p>;
  if (state === "error") return (
    <div className="card space-y-3"><p>{errMsg}</p><button className="btn-ghost" onClick={onExit}>{t("common.back")}</button></div>
  );
  if (state === "done") {
    const pct = score.total ? Math.round((score.correct / score.total) * 100) : 0;
    return (
      <div className="card space-y-4 text-center">
        <h2 className="text-xl font-bold">{t("run.finished")}</h2>
        <p className="text-5xl font-bold text-brand-600">{pct}%</p>
        <p className="muted">{t("run.score", { c: score.correct, n: score.total })}</p>
        {missed.length > 0 && (
          <div className="text-left">
            <p className="mb-1 font-semibold">{t("run.missed")}</p>
            <ul className="space-y-1 text-sm">{missed.map((w) => <li key={w.id}><b>{w.headword}</b> — {w.uz_translation ?? w.definition ?? ""}</li>)}</ul>
          </div>
        )}
        <div className="flex justify-center gap-2">
          <button className="btn-ghost" onClick={onExit}>{t("common.back")}</button>
          <button className="btn-primary" onClick={() => (onRestart ? onRestart() : onExit())}>{t("run.again")}</button>
        </div>
      </div>
    );
  }

  const w = q.word;
  const typing = q.type === "translate" || q.type === "spell" || q.type === "blank" || q.type === "listen" || q.type === "sentence";
  const expected =
    q.type === "translate" || q.type === "mc" ? w.uz_translation :
    q.type === "blank" ? q.blank!.answers[0] : w.headword;

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="flex items-center gap-3">
        <Bar value={(idx / queue.length) * 100} />
        <span className="muted whitespace-nowrap">{idx + 1}/{queue.length}</span>
        <button onClick={onExit} aria-label={t("common.close")}><X size={18} /></button>
      </div>

      <form className="card space-y-4" onSubmit={(e) => { e.preventDefault(); fb ? next() : typing && submit(); }}>
        <p className="muted uppercase tracking-wide">{t(`mode.${q.type}`)}</p>

        {(q.type === "mc" || q.type === "translate") && (
          <div className="flex items-center gap-2"><h2 className="text-3xl font-bold">{w.headword}</h2>
            <button type="button" onClick={() => speak(w.headword)}><Volume2 className="text-brand-600" /></button>
            {w.ipa && <span className="muted">/{w.ipa.replace(/^[/[]+|[/\]]+$/g, "")}/</span>}</div>
        )}
        {q.type === "spell" && <><p>{t("run.spell_prompt")}</p><h2 className="text-3xl font-bold">{w.uz_translation}</h2>{w.part_of_speech && <p className="muted">{w.part_of_speech}</p>}</>}
        {q.type === "blank" && <><p className="text-xl leading-relaxed">{q.blank!.text}</p>{w.uz_translation && <p className="muted">{t("run.hint")}: {w.uz_translation}</p>}</>}
        {q.type === "listen" && (
          <div className="flex items-center gap-3">
            <button type="button" className="btn-primary" onClick={() => speak(w.headword)}><Volume2 size={18} /> {t("run.play")}</button>
            <button type="button" className="btn-ghost" onClick={() => speak(w.headword, 0.5)}><Turtle size={18} /> {t("run.slow")}</button>
          </div>
        )}
        {q.type === "sentence" && <><p>{t("run.sentence_prompt")}</p><h2 className="text-3xl font-bold">{w.headword}</h2>{w.definition && <p className="muted">{w.definition}</p>}</>}

        {q.type === "mc" && (
          <div className="grid gap-2">
            {q.options!.map((o) => {
              const isCorrect = norm(o) === norm(w.uz_translation!);
              const shown = !!fb;
              return (
                <button
                  key={o} type="button" disabled={shown}
                  onClick={() => { setPicked(o); answer(isCorrect, o); }}
                  className={`rounded-xl border px-4 py-3 text-left transition ${
                    shown && isCorrect ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950" :
                    shown && !isCorrect && o === picked ? "border-red-500 bg-red-50 dark:bg-red-950" :
                    "border-slate-300 hover:border-brand-500 dark:border-slate-700"
                  }`}
                >{o}</button>
              );
            })}
          </div>
        )}

        {typing && q.type !== "sentence" && (
          <input ref={inputRef} className="input !py-3 !text-lg" value={input} onChange={(e) => setInput(e.target.value)} readOnly={!!fb}
            autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder={t("run.type_here")} />
        )}
        {q.type === "sentence" && (
          <textarea ref={inputRef} className="input !text-base" rows={3} value={input} onChange={(e) => setInput(e.target.value)} readOnly={!!fb}
            placeholder={t("run.type_sentence")}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); fb ? next() : submit(); } }} />
        )}

        {q.type === "match" && !fb && (
          <MatchQ group={q.group!} onFinish={(res) => {
            let ok = 0;
            for (const g of q.group!) { record(g, "match", "", res[g.id]); if (res[g.id]) ok++; }
            setFb({ correct: ok === q.group!.length, matchScore: `${ok}/${q.group!.length}` });
          }} />
        )}

        {fb && (
          <div className={`animate-fadeIn rounded-xl p-3 ${fb.correct ? "bg-emerald-50 dark:bg-emerald-950" : "bg-red-50 dark:bg-red-950"}`}>
            <p className="flex items-center gap-2 font-semibold">
              {fb.correct ? <><Check size={18} className="text-emerald-600" />{t("run.correct")}</> : <><X size={18} className="text-red-600" />{t("run.wrong")}</>}
              {fb.matchScore && <span className="muted">({fb.matchScore})</span>}
            </p>
            {!fb.correct && q.type !== "match" && q.type !== "sentence" && expected && <p className="mt-1">{t("run.answer_is")}: <b>{expected}</b></p>}
            {fb.notes && fb.notes.length > 0 && (
              <ul className="mt-1 list-disc pl-5 text-sm">{fb.notes.map((n) => <li key={n}>{t(`sent.${n}`)}</li>)}</ul>
            )}
            {q.type === "sentence" && <p className="muted mt-1 text-xs">{t("sent.disclaimer")}</p>}
            {q.type !== "match" && explain(w)}
            {q.type === "match" && q.group!.map((g) => <p key={g.id} className="mt-1 text-sm"><b>{g.headword}</b> = {g.uz_translation}</p>)}
          </div>
        )}

        {!fb && typing && <button className="btn-primary w-full" disabled={!input.trim()}>{t("run.check")}</button>}
        {fb && <button ref={nextBtn} className="btn-primary w-full">{t("run.next")}</button>}
      </form>
    </div>
  );
}

function MatchQ({ group, onFinish }: { group: Word[]; onFinish: (r: Record<number, boolean>) => void }) {
  const left = useMemo(() => shuffle(group), [group]);
  const right = useMemo(() => shuffle(group), [group]);
  const [sel, setSel] = useState<number | null>(null);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [wrong, setWrong] = useState<number | null>(null);
  const first = useRef<Record<number, boolean>>({});

  function pickRight(id: number) {
    if (sel === null || done.has(id)) return;
    const ok = sel === id;
    if (first.current[sel] === undefined) first.current[sel] = ok;
    if (ok) {
      const nd = new Set(done); nd.add(id); setDone(nd); setSel(null);
      if (nd.size === group.length) setTimeout(() => onFinish(first.current as Record<number, boolean>), 350);
    } else { setWrong(id); setTimeout(() => setWrong(null), 300); }
  }
  const cls = (active: boolean, d: boolean, bad: boolean) =>
    `w-full rounded-xl border px-3 py-3 text-left text-sm transition ${
      d ? "border-emerald-500 bg-emerald-50 opacity-60 dark:bg-emerald-950" :
      bad ? "animate-shake border-red-500" :
      active ? "border-brand-500 bg-brand-50 dark:bg-brand-700/30" : "border-slate-300 hover:border-brand-500 dark:border-slate-700"}`;
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="space-y-2">{left.map((w) => (
        <button key={w.id} type="button" disabled={done.has(w.id)} className={cls(sel === w.id, done.has(w.id), false)} onClick={() => setSel(w.id)}>{w.headword}</button>
      ))}</div>
      <div className="space-y-2">{right.map((w) => (
        <button key={w.id} type="button" disabled={done.has(w.id)} className={cls(false, done.has(w.id), wrong === w.id)} onClick={() => pickRight(w.id)}>{w.uz_translation}</button>
      ))}</div>
    </div>
  );
}
