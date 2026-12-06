import { db } from "@/lib/db";
import { fail, guard, nz, ok } from "@/lib/api";
import { LEVELS } from "@/lib/types";
import { WORD_SELECT, WordInput, rowToWord } from "@/lib/words";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request) {
  return guard(() => {
    const sp = new URL(req.url).searchParams;
    const where: string[] = [];
    const args: unknown[] = [];
    const q = sp.get("q")?.trim();
    if (q) {
      where.push("(w.headword LIKE ? OR w.uz_translation LIKE ? OR w.definition LIKE ?)");
      args.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    const level = sp.get("level");
    if (level === "none") where.push("w.cefr_level IS NULL");
    else if (level && (LEVELS as readonly string[]).includes(level)) { where.push("w.cefr_level = ?"); args.push(level); }
    const status = sp.get("status");
    if (status) { where.push("COALESCE(p.status,'new') = ?"); args.push(status); }
    if (sp.get("fav") === "1") where.push("w.is_favorite = 1");
    if (sp.get("review") === "1") where.push("w.needs_review = 1");
    if (sp.get("missing") === "1") where.push("(w.uz_translation IS NULL OR w.uz_translation = '')");
    const list = Number(sp.get("list"));
    if (list) { where.push("w.id IN (SELECT word_id FROM word_list_items WHERE list_id = ?)"); args.push(list); }
    const book = Number(sp.get("book"));
    if (book) { where.push("w.id IN (SELECT word_id FROM word_sources WHERE book_id = ?)"); args.push(book); }

    const clause = where.length ? " WHERE " + where.join(" AND ") : "";
    const limit = Math.min(100, Math.max(1, Number(sp.get("limit")) || 30));
    const offset = Math.max(0, (Number(sp.get("page")) || 1) - 1) * limit;
    const total = (db
      .prepare(`SELECT COUNT(*) AS n FROM words w LEFT JOIN progress p ON p.word_id = w.id${clause}`)
      .get(...args) as { n: number }).n;
    const rows = db
      .prepare(`${WORD_SELECT}${clause} ORDER BY w.headword COLLATE NOCASE LIMIT ? OFFSET ?`)
      .all(...args, limit, offset) as Record<string, unknown>[];
    return ok({ items: rows.map(rowToWord), total, limit });
  });
}

export async function POST(req: Request) {
  return guard(async () => {
    const b = WordInput.parse(await req.json());
    if (db.prepare("SELECT 1 FROM words WHERE headword = ? COLLATE NOCASE").get(b.headword)) {
      return fail("Word already exists", 409);
    }
    const level = b.cefr_level ?? null;
    const r = db
      .prepare(
        `INSERT INTO words (headword, uz_translation, definition, ipa, part_of_speech, example,
           synonyms, antonyms, cefr_level, cefr_source, needs_review)
         VALUES (?,?,?,?,?,?,?,?,?,?,0)`
      )
      .run(
        b.headword, nz(b.uz_translation), nz(b.definition), nz(b.ipa), nz(b.part_of_speech), nz(b.example),
        JSON.stringify(b.synonyms ?? []), JSON.stringify(b.antonyms ?? []), level, level ? "manual" : null
      );
    return ok({ id: Number(r.lastInsertRowid) }, 201);
  });
}
