import { z } from "zod";
import { db } from "@/lib/db";
import { guard, ok } from "@/lib/api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Clears practice history and spaced-repetition state only. Words, books and lists stay untouched. */
export async function POST(req: Request) {
  return guard(async () => {
    z.object({ confirm: z.literal(true) }).parse(await req.json());
    db.transaction(() => {
      db.prepare("DELETE FROM answers").run();
      db.prepare("DELETE FROM sessions").run();
      db.prepare("DELETE FROM progress").run();
    })();
    return ok({ ok: true });
  });
}
