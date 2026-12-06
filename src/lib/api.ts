import { NextResponse } from "next/server";
import { ZodError } from "zod";

export function ok(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}
export function fail(message: string, status = 400, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error: message, ...extra }, { status });
}
export async function guard(fn: () => Promise<Response> | Response) {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ZodError) {
      return fail(e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "), 422);
    }
    const code = (e as { code?: string }).code;
    if (code === "SQLITE_CONSTRAINT_UNIQUE") return fail("Already exists", 409);
    console.error(e);
    return fail(e instanceof Error ? e.message : "Server error", 500);
  }
}
/** Empty strings become null so the database never stores blank "values". */
export const nz = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const s = v.trim();
  return s === "" ? null : s;
};
