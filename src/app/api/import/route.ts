import { db } from "@/lib/db";
import { fail, guard, nz, ok } from "@/lib/api";
import { mapHeader, parseCsv } from "@/lib/csv";
import { LEVELS, type Level } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const stripIpa = (s: string | null) => (s ? s.replace(/^[\/\[]+|[\/\]]+$/g, "").trim() || null : null);
const list = (s: string | null) => (s ? s.split(/[;|,]/).map((x) => x.trim()).filter(Boolean) : []);

/** CSV dictionary import: fills in translations, IPA, levels etc. Never guesses missing values. */
export async function POST(req: Request) {
  return guard(async () => {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return fail("No file uploaded", 400);
    if (file.size > 20 * 1024 * 1024) return fail("File is larger than 20 MB", 413);
    const overwrite = form.get("overwrite") === "1";

    const rows = parseCsv(await file.text());
    if (rows.length < 2) return fail("The file has no data rows", 422);
    const col = mapHeader(rows[0]);
    if (col.headword === undefined) {
      return fail("The first row must be a header with a 'word' column (e.g. word,uz,ipa,level)", 422);
    }
    const get = (r: string[], f: string) => (col[f] === undefined ? null : nz(r[col[f]] ?? ""));

    const find = db.prepare("SELECT id, cefr_level, cefr_source FROM words WHERE headword = ? COLLATE NOCASE");
    const insert = db.prepare(
      `INSERT INTO words (headword, uz_translation, definition, ipa, part_of_speech, example, synonyms, antonyms, cefr_level, cefr_source, needs_review)
       VALUES (?,?,?,?,?,?,?,?,?,?,0)`
    );
    const fill = (c: string) => (overwrite ? `${c} = COALESCE(?, ${c})` : `${c} = COALESCE(NULLIF(${c},''), ?)`);
    const update = db.prepare(
      `UPDATE words SET ${fill("uz_translation")}, ${fill("definition")}, ${fill("ipa")}, ${fill("part_of_speech")}, ${fill("example")},
         ${fill("synonyms")}, ${fill("antonyms")} WHERE id = ?`
    );
    const setLevel = db.prepare("UPDATE words SET cefr_level = ?, cefr_source = 'wordlist' WHERE id = ?");

    let added = 0, updated = 0, skipped = 0;
    const problems: string[] = [];
    db.transaction(() => {
      rows.slice(1).forEach((r, i) => {
        const line = i + 2;
        const head = get(r, "headword");
        if (!head || head.length > 80) { skipped++; problems.push(`Row ${line}: missing or invalid word`); return; }
        let level: Level | null = null;
        const lvRaw = get(r, "level");
        if (lvRaw) {
          const up = lvRaw.toUpperCase();
          if ((LEVELS as readonly string[]).includes(up)) level = up as Level;
          else problems.push(`Row ${line}: unknown level "${lvRaw}" ignored`);
        }
        const syn = list(get(r, "synonyms"));
        const ant = list(get(r, "antonyms"));
        const found = find.get(head) as { id: number; cefr_level: Level | null; cefr_source: string | null } | undefined;
        if (found) {
          update.run(
            get(r, "uz"), get(r, "definition"), stripIpa(get(r, "ipa")), get(r, "pos"), get(r, "example"),
            syn.length ? JSON.stringify(syn) : null, ant.length ? JSON.stringify(ant) : null, found.id
          );
          if (level && (!found.cefr_level || (overwrite && found.cefr_source !== "manual"))) setLevel.run(level, found.id);
          updated++;
        } else {
          insert.run(
            head, get(r, "uz"), get(r, "definition"), stripIpa(get(r, "ipa")), get(r, "pos"), get(r, "example"),
            JSON.stringify(syn), JSON.stringify(ant), level, level ? "wordlist" : null
          );
          added++;
        }
      });
    })();
    return ok({ added, updated, skipped, problems: problems.slice(0, 25), problemCount: problems.length });
  });
}
