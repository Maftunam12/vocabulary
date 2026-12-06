import { z } from "zod";
import { db } from "@/lib/db";
import { guard, ok } from "@/lib/api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request) {
  return guard(async () => {
    const b = z.object({ listId: z.number().int(), wordId: z.number().int(), remove: z.boolean().optional() }).parse(await req.json());
    if (b.remove) db.prepare("DELETE FROM word_list_items WHERE list_id=? AND word_id=?").run(b.listId, b.wordId);
    else db.prepare("INSERT OR IGNORE INTO word_list_items (list_id, word_id) VALUES (?,?)").run(b.listId, b.wordId);
    return ok({ ok: true });
  });
}
