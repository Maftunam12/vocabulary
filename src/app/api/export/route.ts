import { db } from "@/lib/db";
import { guard } from "@/lib/api";
import { toCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  return guard(() => {
    const rows = db
      .prepare(
        `SELECT w.headword, w.uz_translation, w.definition, w.ipa, w.part_of_speech, w.example,
           w.synonyms, w.antonyms, w.cefr_level,
           (SELECT b.title FROM word_sources s JOIN books b ON b.id=s.book_id WHERE s.word_id=w.id LIMIT 1) AS book,
           (SELECT s.page FROM word_sources s WHERE s.word_id=w.id LIMIT 1) AS page
         FROM words w ORDER BY w.headword COLLATE NOCASE`
      )
      .all() as Record<string, string | number | null>[];
    const j = (s: unknown) => { try { return (JSON.parse(String(s ?? "[]")) as string[]).join("; "); } catch { return ""; } };
    const header = ["word", "uz", "definition", "ipa", "pos", "example", "synonyms", "antonyms", "level", "book", "page"];
    const body = rows.map((r) => [r.headword, r.uz_translation, r.definition, r.ipa, r.part_of_speech, r.example, j(r.synonyms), j(r.antonyms), r.cefr_level, r.book, r.page]);
    return new Response(toCsv([header, ...body]), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="vocabulary.csv"' },
    });
  });
}
