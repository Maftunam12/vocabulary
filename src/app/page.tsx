"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Bar as RBar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BookOpen, Flame, Target, TrendingUp } from "lucide-react";
import { useApp } from "@/components/Providers";
import { Bar, LEVEL_HEX, LevelBadge, PageTitle } from "@/components/ui";
import { api } from "@/lib/client";
import { STATUSES, type Stats } from "@/lib/types";

const STATUS_HEX: Record<string, string> = {
  new: "#94a3b8", learning: "#0ea5e9", difficult: "#f43f5e", almost: "#f59e0b", mastered: "#10b981",
};

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="card">
      <p className="muted">{label}</p>
      <p className="mt-1 text-3xl font-bold">{value}</p>
      {sub && <p className="muted mt-1">{sub}</p>}
    </div>
  );
}

export default function Dashboard() {
  const { t } = useApp();
  const [s, setS] = useState<Stats | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    api<Stats>("/api/stats").then(setS).catch((e) => setErr(e.message));
  }, []);

  if (err) return <p className="text-red-600">{err}</p>;
  if (!s) return <p className="muted">{t("common.loading")}</p>;

  const goalPct = Math.round((s.todayWords / s.dailyGoal) * 100);
  return (
    <div className="space-y-6">
      <PageTitle title={t("dash.title")} subtitle={t("dash.subtitle")} />

      {s.words === 0 && (
        <div className="card border-dashed text-center">
          <p className="font-semibold">{t("dash.empty.title")}</p>
          <p className="muted mt-1">{t("dash.empty.text")}</p>
          <div className="mt-3 flex justify-center gap-2">
            <Link href="/books" className="btn-primary">{t("dash.empty.books")}</Link>
            <Link href="/vocabulary" className="btn-ghost">{t("dash.empty.import")}</Link>
          </div>
        </div>
      )}

      {s.dueCount > 0 && (
        <div className="card flex flex-wrap items-center justify-between gap-3 border-brand-500 bg-brand-50 dark:bg-brand-700/20">
          <p className="font-medium">{t("dash.due", { n: s.dueCount })}</p>
          <Link href="/review" className="btn-primary">{t("dash.start_review")}</Link>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={t("dash.books")} value={s.books} />
        <Stat label={t("dash.words")} value={s.words} sub={s.needsReview ? t("dash.needs_review", { n: s.needsReview }) : undefined} />
        <Stat label={t("dash.learned")} value={s.learned} />
        <Stat label={t("dash.remaining")} value={s.remaining} />
        <Stat label={t("dash.current_level")} value={s.currentLevel ? <LevelBadge level={s.currentLevel} /> : "—"} />
        <Stat label={t("dash.streak")} value={<span className="inline-flex items-center gap-1"><Flame className="text-orange-500" size={26} />{s.streak}</span>} sub={t("dash.days")} />
        <Stat label={t("dash.accuracy")} value={s.accuracy === null ? "—" : `${s.accuracy}%`} sub={t("dash.answers", { n: s.answersTotal })} />
        <Stat label={t("dash.missing_tr")} value={s.missingTranslation} sub={t("dash.missing_tr_hint")} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card">
          <h2 className="flex items-center gap-2 font-semibold"><Target size={18} /> {t("dash.daily_goal")}</h2>
          <p className="mt-3 text-3xl font-bold">{s.todayWords}<span className="muted"> / {s.dailyGoal}</span></p>
          <div className="mt-2"><Bar value={goalPct} color={goalPct >= 100 ? "#10b981" : "#6366f1"} /></div>
          <p className="muted mt-2">{goalPct >= 100 ? t("dash.goal_done") : t("dash.goal_left", { n: s.dailyGoal - s.todayWords })}</p>
        </div>
        <div className="card lg:col-span-2">
          <h2 className="flex items-center gap-2 font-semibold"><TrendingUp size={18} /> {t("dash.weekly")}</h2>
          <div className="mt-3 h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={s.weekly}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                <XAxis dataKey="day" fontSize={12} />
                <YAxis allowDecimals={false} fontSize={12} width={28} />
                <Tooltip />
                <RBar dataKey="correct" stackId="a" fill="#10b981" name={t("dash.correct")} radius={[0, 0, 0, 0]} />
                <RBar dataKey="wrong" stackId="a" fill="#f43f5e" name={t("dash.wrong")} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card">
        <h2 className="mb-3 font-semibold">{t("dash.statuses")}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {STATUSES.map((k) => (
            <div key={k}>
              <div className="flex items-center justify-between text-sm">
                <span>{t(`status.${k}`)}</span><b>{s.statuses[k]}</b>
              </div>
              <Bar value={s.words ? (s.statuses[k] / s.words) * 100 : 0} color={STATUS_HEX[k]} />
            </div>
          ))}
        </div>
      </div>

      <div>
        <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold"><BookOpen size={20} /> {t("dash.levels")}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {s.levels.map((l) => {
            const pct = l.total ? Math.round((l.learned / l.total) * 100) : 0;
            return (
              <div key={l.level} className="card">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold">{t(`level.${l.level}`)}</h3>
                  <LevelBadge level={l.level} />
                </div>
                <div className="mt-3 grid grid-cols-3 text-center text-sm">
                  <div><b className="block text-lg">{l.total}</b><span className="muted">{t("dash.total")}</span></div>
                  <div><b className="block text-lg">{l.learned}</b><span className="muted">{t("dash.learned_short")}</span></div>
                  <div><b className="block text-lg">{l.total - l.learned}</b><span className="muted">{t("dash.not_learned")}</span></div>
                </div>
                <div className="mt-3 flex items-center gap-2"><Bar value={pct} color={LEVEL_HEX[l.level]} /><span className="text-sm font-semibold">{pct}%</span></div>
                <div className="mt-3 flex gap-2">
                  <Link href={`/vocabulary?level=${l.level}`} className="btn-ghost flex-1 !py-1.5">{t("nav.vocabulary")}</Link>
                  {l.level !== "none" && <Link href={`/practice?level=${l.level}`} className="btn-primary flex-1 !py-1.5">{t("nav.practice")}</Link>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
