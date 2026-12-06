import { z } from "zod";
import { db } from "@/lib/db";
import { guard, ok } from "@/lib/api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request) {
  return guard(async () => {
    const { sessionId } = z.object({ sessionId: z.number().int() }).parse(await req.json());
    db.prepare("UPDATE sessions SET finished_at = datetime('now') WHERE id = ?").run(sessionId);
    return ok({ ok: true });
  });
}
