"use client";
import { useEffect, useState } from "react";
import { Ear, Grid2x2, Keyboard, ListChecks, MessageSquare, PenLine, Shuffle, TextCursorInput } from "lucide-react";
import { useApp } from "@/components/Providers";
import { PracticeRunner, type Mode } from "@/components/PracticeRunner";
import { LevelSelect, PageTitle } from "@/components/ui";

const MODES: { id: Mode; Icon: typeof Ear }[] = [
  { id: "mc", Icon: ListChecks }, { id: "translate", Icon: PenLine }, { id: "spell", Icon: Keyboard },
  { id: "blank", Icon: TextCursorInput }, { id: "match", Icon: Grid2x2 }, { id: "listen", Icon: Ear },
  { id: "sentence", Icon: MessageSquare }, { id: "mix", Icon: Shuffle },
];

export default function PracticePage() {
  const { t } = useApp();
  const [level, setLevel] = useState("");
  const [count, setCount] = useState(10);
  const [mode, setMode] = useState<Mode | null>(null);
  const [run, setRun] = useState(0);

  useEffect(() => {
    const l = new URLSearchParams(window.location.search).get("level");
    if (l) setLevel(l);
  }, []);

  if (mode) return <PracticeRunner key={run} onRestart={() => setRun((r) => r + 1)} mode={mode} level={level} count={count} source="any" onExit={() => setMode(null)} />;
  return (
    <div className="space-y-5">
      <PageTitle title={t("practice.title")} subtitle={t("practice.subtitle")} />
      <div className="card grid gap-3 sm:grid-cols-2">
        <div>
          <label className="muted mb-1 block">{t("practice.level")}</label>
          <LevelSelect value={level} onChange={setLevel} withMixed withNone placeholder={t("practice.choose_level")} />
        </div>
        <div>
          <label className="muted mb-1 block">{t("practice.count")}</label>
          <select className="input" value={count} onChange={(e) => setCount(Number(e.target.value))}>
            {[5, 10, 20, 30, 50].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
      </div>
      {!level && <p className="muted">{t("practice.pick_first")}</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {MODES.map(({ id, Icon }, i) => (
          <button key={id} disabled={!level} onClick={() => setMode(id)}
            className="card text-left transition hover:-translate-y-0.5 hover:border-brand-500 disabled:cursor-not-allowed disabled:opacity-50">
            <Icon className="text-brand-600" />
            <p className="mt-2 font-semibold">{i + 1}. {t(`mode.${id}`)}</p>
            <p className="muted mt-1">{t(`mode.${id}.desc`)}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
