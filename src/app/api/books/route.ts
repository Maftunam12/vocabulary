import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { db, UPLOAD_DIR } from "@/lib/db";
import { fail, guard, nz, ok } from "@/lib/api";
import { ingestBook } from "@/lib/ingest";
import { LEVELS, type Level } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_BYTES = 80 * 1024 * 1024;

export async function GET() {
  return guard(() =>
    ok(db.prepare(
      `SELECT b.id, b.title, b.file_name, b.file_type, b.page_count, b.status, b.created_at,
         (SELECT COUNT(*) FROM word_sources s WHERE s.book_id = b.id) AS word_count
       FROM books b ORDER BY b.id DESC`
    ).all())
  );
}

export async function POST(req: Request) {
  return guard(async () => {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return fail("No file uploaded", 400);
    const ext = path.extname(file.name).toLowerCase().slice(1);
    if (!["pdf", "docx", "txt"].includes(ext)) return fail("Only PDF, DOCX and TXT files are supported", 415);
    if (file.size === 0) return fail("File is empty", 400);
    if (file.size > MAX_BYTES) return fail("File is larger than 80 MB", 413);

    const buf = Buffer.from(await file.arrayBuffer());
    // Check magic bytes so a renamed file is rejected.
    if (ext === "pdf" && buf.subarray(0, 4).toString() !== "%PDF") return fail("Not a valid PDF", 415);
    if (ext === "docx" && buf.subarray(0, 2).toString() !== "PK") return fail("Not a valid DOCX", 415);

    const lvRaw = nz(form.get("level"));
    const bookLevel = lvRaw && (LEVELS as readonly string[]).includes(lvRaw) ? (lvRaw as Level) : null;
    const title = (nz(form.get("title")) ?? path.basename(file.name, path.extname(file.name))).slice(0, 200);

    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    const stored = path.join(UPLOAD_DIR, `${randomUUID()}.${ext}`);
    await fs.writeFile(stored, buf);
    const r = db
      .prepare("INSERT INTO books (title, file_name, file_type, stored_path) VALUES (?,?,?,?)")
      .run(title, file.name.slice(0, 255), ext, stored);
    const bookId = Number(r.lastInsertRowid);
    try {
      const summary = await ingestBook(bookId, bookLevel);
      return ok({ bookId, ...summary }, 201);
    } catch (e) {
      db.prepare("UPDATE books SET status='error' WHERE id=?").run(bookId);
      throw e;
    }
  });
}

export async function DELETE(req: Request) {
  return guard(async () => {
    const id = Number(new URL(req.url).searchParams.get("id"));
    const row = db.prepare("SELECT stored_path FROM books WHERE id=?").get(id) as { stored_path: string } | undefined;
    if (!row) return fail("Not found", 404);
    db.prepare("DELETE FROM books WHERE id=?").run(id); // words are kept; only their book reference goes
    await fs.rm(row.stored_path, { force: true });
    return ok({ ok: true });
  });
}
