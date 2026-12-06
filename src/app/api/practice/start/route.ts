import { z } from "zod";
import { db } from "@/lib/db";
import { fail, guard, ok } from "@/lib/api";
import { LEVELS } from "@/lib/types";
import { WORD_SELECT, rowToWord } from "@/lib/words";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const Body = z.object({
  mode: z.enum(["mc", "translate", "spell", "blank", "match", "listen", "sentence", "mix"]),
  level: z.string(), // A1..C2, "none" (unclassified) or "mixed" (only when the user explicitly picks it)
  count: z.number().int().min(3).max(60),
  source: z.enum(["any", "due"]).default("any"),
});

export async function POST(req: Request) {
  return guard(async () => {
    const b = Body.parse(await req.json());
    const where: string[] = [];
    const args: unknown[] = [];
    if ((LEVELS as readonly string[]).includes(b.level)) { where.push("w.cefr_level = ?"); args.push(b.level); }
    else if (b.level === "none") where.push("w.cefr_level IS NULL");
    else if (b.level !== "mixed") return fail("Invalid level", 422);

    if (["mc", "translate", "spell", "match"].includes(b.mode)) where.push("w.uz_translation IS NOT NULL AND w.uz_translation != ''");
    if (b.mode === "blank") where.push("w.example IS NOT NULL AND w.example != ''");
    if (b.source === "due") where.push("(p.word_id IS NULL OR p.due_at <= datetime('now'))");

    const clause = where.length ? " WHERE " + where.join(" AND ") : "";
    // Due words first, then never-seen, then not-yet-due; words answered wrongly more often come earlier.
    const rows = db
      .prepare(
        `${WORD_SELECT}${clause}
         ORDER BY CASE WHEN p.word_id IS NULL THEN 1 WHEN p.due_at <= datetime('now') THEN 0 ELSE 2 END,
                  COALESCE(p.wrong_count,0) DESC, RANDOM() LIMIT ?`
      )
      .all(...args, b.count) as Record<string, unknown>[];
    if (!rows.length) return fail("No suitable words for this mode and level", 404, { code: "no_words" });

    const pool = (db
      .prepare("SELECT DISTINCT uz_translation AS t FROM words WHERE uz_translation IS NOT NULL AND uz_translation != '' ORDER BY RANDOM() LIMIT 120")
      .all() as { t: string }[]).map((r) => r.t);

    const s = db.prepare("INSERT INTO sessions (mode, level) VALUES (?, ?)").run(b.mode, b.level === "mixed" ? null : b.level);
    return ok({ sessionId: Number(s.lastInsertRowid), words: rows.map(rowToWord), pool });
  });
}
