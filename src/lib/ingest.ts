import { db } from "./db";
import { readPages } from "./extract";
import { parsePages } from "./parse";
import type { Level } from "./types";

export interface IngestSummary {
  entries: number;
  added: number;
  merged: number;
  pages: number;
  format: string;
  withLevel: number;
  warnings: string[];
}

/** Reads a stored book, extracts entries and merges them into the words table without duplicates. */
export async function ingestBook(bookId: number, bookLevel: Level | null): Promise<IngestSummary> {
  const book = db.prepare("SELECT * FROM books WHERE id = ?").get(bookId) as
    | { id: number; stored_path: string; file_type: "pdf" | "docx" | "txt" }
    | undefined;
  if (!book) throw new Error("Book not found");

  const { pages, warnings } = await readPages(book.stored_path, book.file_type);
  const { entries, format } = parsePages(pages);
  if (format === "none") warnings.push("no_entries");

  const find = db.prepare("SELECT id FROM words WHERE headword = ? COLLATE NOCASE");
  const insert = db.prepare(
    `INSERT INTO words (headword, definition, ipa, part_of_speech, example, cefr_level, cefr_source, needs_review)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
  );
  const update = db.prepare(
    `UPDATE words SET
       definition = COALESCE(NULLIF(definition,''), ?),
       ipa = COALESCE(NULLIF(ipa,''), ?),
       part_of_speech = COALESCE(NULLIF(part_of_speech,''), ?),
       example = COALESCE(NULLIF(example,''), ?),
       cefr_source = CASE WHEN cefr_level IS NULL AND ? IS NOT NULL THEN ? ELSE cefr_source END,
       cefr_level = COALESCE(cefr_level, ?)
     WHERE id = ?`
  );
  const hasSource = db.prepare("SELECT 1 FROM word_sources WHERE word_id = ? AND book_id = ?");
  const addSource = db.prepare(
    "INSERT INTO word_sources (word_id, book_id, page, context_sentence) VALUES (?, ?, ?, ?)"
  );

  let added = 0, merged = 0, withLevel = 0;
  db.transaction(() => {
    for (const e of entries) {
      // Level evidence: a CEFR heading printed in the book, else the level the user chose at upload.
      const level = e.level ?? bookLevel;
      const levelSource = e.level ? "book" : bookLevel ? "manual" : null;
      if (level) withLevel++;
      const row = find.get(e.headword) as { id: number } | undefined;
      let wordId: number;
      if (row) {
        wordId = row.id;
        update.run(e.definition, e.ipa, e.pos, e.example, level, levelSource, level, wordId);
        merged++;
      } else {
        wordId = Number(
          insert.run(e.headword, e.definition, e.ipa, e.pos, e.example, level, levelSource).lastInsertRowid
        );
        added++;
      }
      if (!hasSource.get(wordId, bookId)) addSource.run(wordId, bookId, e.page, e.context);
    }
    db.prepare("UPDATE books SET page_count = ?, status = ? WHERE id = ?").run(
      pages.length, entries.length ? "extracted" : "error", bookId
    );
  })();

  if (entries.length && withLevel === 0) warnings.push("no_levels");
  return { entries: entries.length, added, merged, pages: pages.length, format, withLevel, warnings };
}
