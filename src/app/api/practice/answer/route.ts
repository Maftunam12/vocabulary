import { z } from "zod";
import { db } from "@/lib/db";
import { fail, guard, ok } from "@/lib/api";
import { review } from "@/lib/srs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const Body = z.object({
  sessionId: z.number().int(),
  wordId: z.number().int(),
  type: z.string().max(20),
  answer: z.string().max(1000).optional(),
  correct: z.boolean(),
});

interface P { ease: number; interval_days: number; streak: number; correct_count: number; wrong_count: number }

export async function POST(req: Request) {
  return guard(async () => {
    const b = Body.parse(await req.json());
    if (!db.prepare("SELECT 1 FROM sessions WHERE id=?").get(b.sessionId)) return fail("Unknown session", 404);
    if (!db.prepare("SELECT 1 FROM words WHERE id=?").get(b.wordId)) return fail("Unknown word", 404);

    let status = "new";
    db.transaction(() => {
      db.prepare("INSERT INTO answers (session_id, word_id, exercise_type, user_answer, is_correct) VALUES (?,?,?,?,?)")
        .run(b.sessionId, b.wordId, b.type, b.answer ?? null, b.correct ? 1 : 0);
      const row = db.prepare("SELECT * FROM progress WHERE word_id=?").get(b.wordId) as P | undefined;
      const r = review(
        row
          ? { ease: row.ease, intervalDays: row.interval_days, streak: row.streak, correct: row.correct_count, wrong: row.wrong_count }
          : { ease: 2.5, intervalDays: 0, streak: 0, correct: 0, wrong: 0 },
        b.correct
      );
      status = r.status;
      const due = r.dueAt.slice(0, 19).replace("T", " "); // same format as SQLite datetime('now')
      db.prepare(
        `INSERT INTO progress (word_id,status,ease,interval_days,streak,correct_count,wrong_count,due_at,last_reviewed_at)
         VALUES (?,?,?,?,?,?,?,?,datetime('now'))
         ON CONFLICT(word_id) DO UPDATE SET status=excluded.status, ease=excluded.ease, interval_days=excluded.interval_days,
           streak=excluded.streak, correct_count=excluded.correct_count, wrong_count=excluded.wrong_count,
           due_at=excluded.due_at, last_reviewed_at=excluded.last_reviewed_at`
      ).run(b.wordId, r.status, r.state.ease, r.state.intervalDays, r.state.streak, r.state.correct, r.state.wrong, due);
    })();
    return ok({ status });
  });
}
