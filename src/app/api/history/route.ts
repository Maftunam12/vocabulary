import { db } from "@/lib/db";
import { guard, ok } from "@/lib/api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  return guard(() =>
    ok(db.prepare(
      `SELECT s.id, s.mode, s.level, s.started_at, s.finished_at,
         COUNT(a.id) AS total, COALESCE(SUM(a.is_correct),0) AS correct
       FROM sessions s LEFT JOIN answers a ON a.session_id = s.id
       GROUP BY s.id HAVING total > 0 ORDER BY s.id DESC LIMIT 100`
    ).all())
  );
}
