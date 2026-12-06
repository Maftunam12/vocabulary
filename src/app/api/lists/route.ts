import { z } from "zod";
import { db } from "@/lib/db";
import { fail, guard, ok } from "@/lib/api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  return guard(() =>
    ok(db.prepare(
      `SELECT l.id, l.name, COUNT(i.word_id) AS count FROM word_lists l
       LEFT JOIN word_list_items i ON i.list_id = l.id GROUP BY l.id ORDER BY l.name COLLATE NOCASE`
    ).all())
  );
}

export async function POST(req: Request) {
  return guard(async () => {
    const { name } = z.object({ name: z.string().trim().min(1).max(60) }).parse(await req.json());
    const r = db.prepare("INSERT INTO word_lists (name) VALUES (?)").run(name);
    return ok({ id: Number(r.lastInsertRowid) }, 201);
  });
}

export async function DELETE(req: Request) {
  return guard(() => {
    const id = Number(new URL(req.url).searchParams.get("id"));
    const r = db.prepare("DELETE FROM word_lists WHERE id = ?").run(id);
    return r.changes ? ok({ ok: true }) : fail("Not found", 404);
  });
}
