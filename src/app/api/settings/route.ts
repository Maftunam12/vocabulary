import { z } from "zod";
import { db } from "@/lib/db";
import { guard, ok } from "@/lib/api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  return guard(() => {
    const rows = db.prepare("SELECT key, value FROM settings").all() as { key: string; value: string }[];
    return ok(Object.fromEntries(rows.map((r) => [r.key, r.value])));
  });
}

export async function PUT(req: Request) {
  return guard(async () => {
    const body = z.object({ daily_goal: z.number().int().min(1).max(500) }).parse(await req.json());
    db.prepare("INSERT INTO settings (key,value) VALUES ('daily_goal',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(String(body.daily_goal));
    return ok({ daily_goal: body.daily_goal });
  });
}
