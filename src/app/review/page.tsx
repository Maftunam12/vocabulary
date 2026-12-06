"use client";
import { useEffect, useState } from "react";
import { useApp } from "@/components/Providers";
import { PracticeRunner } from "@/components/PracticeRunner";
import { Bar, LevelSelect, PageTitle } from "@/components/ui";
import { api } from "@/lib/client";
import { STATUSES, type Stats } from "@/lib/types";

export default function ReviewPage() {
  const { t } = useApp();
  const [s, setS] = useState<Stats | null>(null);
  const [level, setLevel] = useState("");
  const [running, setRunning] = useState(false);
  const [run, setRun] = useState(0);
  useEffect(() => { if (!running) api<Stats>("/api/stats").then(setS).catch(() => {}); }, [running]);

  if (running) return <PracticeRunner key={run} onRestart={() => setRun((r) => r + 1)} mode="mix" level={level} count={Math.max(5, Math.min(60, s?.dailyGoal ?? 10))} source="due" onExit={() => setRunning(false)} />;
  return (
    <div className="space-y-5">
      <PageTitle title={t("review.title")} subtitle={t("review.subtitle")} />
      {s && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="card"><p className="muted">{t("review.due")}</p><p className="text-3xl font-bold">{s.dueCount}</p></div>
            <div className="card"><p className="muted">{t("review.new")}</p><p className="text-3xl font-bold">{s.newCount}</p></div>
            <div className="card col-span-2 sm:col-span-1"><p className="muted">{t("dash.daily_goal")}</p><p className="text-3xl font-bold">{s.todayWords}/{s.dailyGoal}</p></div>
          </div>
          <div className="card">
            <h2 className="mb-3 font-semibold">{t("dash.statuses")}</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {STATUSES.map((k) => (
                <div key={k}><div className="flex justify-between text-sm"><span>{t(`status.${k}`)}</span><b>{s.statuses[k]}</b></div>
                  <Bar value={s.words ? (s.statuses[k] / s.words) * 100 : 0} /></div>
              ))}
            </div>
          </div>
        </>
      )}
      <div className="card space-y-3">
        <p className="muted">{t("review.explain")}</p>
        <LevelSelect value={level} onChange={setLevel} withMixed withNone placeholder={t("practice.choose_level")} />
        <button className="btn-primary w-full" disabled={!level} onClick={() => setRunning(true)}>{t("review.start")}</button>
      </div>
    </div>
  );
}
