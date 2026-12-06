import { db } from "@/lib/db";
import { guard, ok } from "@/lib/api";
import { LEVELS, STATUSES, type Level, type Stats, type Status } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const addDays = (s: string, n: number) => {
  const d = new Date(s + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export async function GET() {
  return guard(() => {
    const t = db
      .prepare(
        `SELECT (SELECT COUNT(*) FROM books) AS books, COUNT(*) AS words,
           COALESCE(SUM(CASE WHEN p.status IN ('almost','mastered') THEN 1 ELSE 0 END),0) AS learned,
           COALESCE(SUM(w.needs_review),0) AS needsReview,
           COALESCE(SUM(CASE WHEN w.uz_translation IS NULL OR w.uz_translation = '' THEN 1 ELSE 0 END),0) AS missing
         FROM words w LEFT JOIN progress p ON p.word_id = w.id`
      )
      .get() as { books: number; words: number; learned: number; needsReview: number; missing: number };

    const lv = db
      .prepare(
        `SELECT w.cefr_level AS level, COUNT(*) AS total,
           COALESCE(SUM(CASE WHEN p.status IN ('almost','mastered') THEN 1 ELSE 0 END),0) AS learned
         FROM words w LEFT JOIN progress p ON p.word_id = w.id GROUP BY w.cefr_level`
      )
      .all() as { level: Level | null; total: number; learned: number }[];
    const levels = [...LEVELS, "none" as const].map((l) => {
      const r = lv.find((x) => (x.level ?? "none") === l);
      return { level: l, total: r?.total ?? 0, learned: r?.learned ?? 0 };
    });

    const statuses = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<Status, number>;
    for (const r of db
      .prepare(
        `SELECT COALESCE(p.status,'new') AS s, COUNT(*) AS n
         FROM words w LEFT JOIN progress p ON p.word_id = w.id GROUP BY s`
      )
      .all() as { s: Status; n: number }[]) statuses[r.s] = r.n;

    const acc = db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(is_correct),0) AS c FROM answers").get() as { n: number; c: number };
    const today = (db.prepare("SELECT date('now','localtime') AS d").get() as { d: string }).d;
    const days = db
      .prepare(
        `SELECT date(answered_at,'localtime') AS d, COUNT(*) AS n, SUM(is_correct) AS c
         FROM answers WHERE answered_at >= datetime('now','-90 days') GROUP BY d`
      )
      .all() as { d: string; n: number; c: number }[];
    const byDay = new Map(days.map((x) => [x.d, x]));

    let streak = 0;
    let cursor = byDay.has(today) ? today : addDays(today, -1);
    while (byDay.has(cursor)) { streak++; cursor = addDays(cursor, -1); }

    const weekly = Array.from({ length: 7 }, (_, i) => {
      const d = addDays(today, i - 6);
      const r = byDay.get(d);
      return { day: d.slice(5), correct: r?.c ?? 0, wrong: (r?.n ?? 0) - (r?.c ?? 0) };
    });

    const goalRow = db.prepare("SELECT value FROM settings WHERE key='daily_goal'").get() as { value: string } | undefined;
    const todayWords = (db
      .prepare("SELECT COUNT(DISTINCT word_id) AS n FROM answers WHERE date(answered_at,'localtime') = date('now','localtime')")
      .get() as { n: number }).n;
    const dueCount = (db.prepare("SELECT COUNT(*) AS n FROM progress WHERE due_at <= datetime('now')").get() as { n: number }).n;
    const newCount = (db.prepare("SELECT COUNT(*) AS n FROM words w WHERE NOT EXISTS (SELECT 1 FROM progress p WHERE p.word_id = w.id)").get() as { n: number }).n;

    // Current level = first level that has words and is below 80% learned.
    const withWords = levels.filter((l) => l.level !== "none" && l.total > 0);
    const current = withWords.find((l) => l.learned / l.total < 0.8) ?? withWords[withWords.length - 1];

    const stats: Stats = {
      books: t.books, words: t.words, learned: t.learned, remaining: t.words - t.learned,
      needsReview: t.needsReview, missingTranslation: t.missing,
      currentLevel: (current?.level as Level) ?? null,
      streak, accuracy: acc.n ? Math.round((acc.c / acc.n) * 100) : null, answersTotal: acc.n,
      dailyGoal: Number(goalRow?.value ?? 10), todayWords, dueCount, newCount, weekly, statuses, levels,
    };
    return ok(stats);
  });
}
