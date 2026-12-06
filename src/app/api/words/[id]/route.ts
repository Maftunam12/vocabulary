import { db } from "@/lib/db";
import { fail, guard, nz, ok } from "@/lib/api";
import { WordInput } from "@/lib/words";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  return guard(async () => {
    const id = Number(params.id);
    if (!Number.isInteger(id)) return fail("Bad id", 400);
    const b = WordInput.partial().parse(await req.json());
    const sets: string[] = [];
    const args: unknown[] = [];
    const text = ["headword", "uz_translation", "definition", "ipa", "part_of_speech", "example"] as const;
    for (const k of text) {
      if (k in b) {
        const v = nz(b[k]);
        if (k === "headword" && !v) return fail("headword required", 422);
        sets.push(`${k} = ?`);
        args.push(v);
      }
    }
    if (b.synonyms) { sets.push("synonyms = ?"); args.push(JSON.stringify(b.synonyms)); }
    if (b.antonyms) { sets.push("antonyms = ?"); args.push(JSON.stringify(b.antonyms)); }
    if ("cefr_level" in b) {
      sets.push("cefr_level = ?", "cefr_source = ?");
      args.push(b.cefr_level ?? null, b.cefr_level ? "manual" : null);
    }
    if (b.is_favorite !== undefined) { sets.push("is_favorite = ?"); args.push(b.is_favorite ? 1 : 0); }
    if (b.needs_review !== undefined) { sets.push("needs_review = ?"); args.push(b.needs_review ? 1 : 0); }
    if (!sets.length) return fail("Nothing to update", 400);
    const r = db.prepare(`UPDATE words SET ${sets.join(", ")} WHERE id = ?`).run(...args, id);
    if (!r.changes) return fail("Not found", 404);
    return ok({ ok: true });
  });
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  return guard(() => {
    const r = db.prepare("DELETE FROM words WHERE id = ?").run(Number(params.id));
    return r.changes ? ok({ ok: true }) : fail("Not found", 404);
  });
}
