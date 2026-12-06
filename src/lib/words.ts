import { z } from "zod";
import { LEVELS, type Word } from "./types";

export const WordInput = z.object({
  headword: z.string().trim().min(1).max(80),
  uz_translation: z.string().trim().max(300).nullable().optional(),
  definition: z.string().trim().max(1000).nullable().optional(),
  ipa: z.string().trim().max(80).nullable().optional(),
  part_of_speech: z.string().trim().max(40).nullable().optional(),
  example: z.string().trim().max(600).nullable().optional(),
  synonyms: z.array(z.string().trim().max(60)).max(30).optional(),
  antonyms: z.array(z.string().trim().max(60)).max(30).optional(),
  cefr_level: z.enum(LEVELS).nullable().optional(),
  is_favorite: z.boolean().optional(),
  needs_review: z.boolean().optional(),
});

const arr = (s: unknown): string[] => {
  if (typeof s !== "string" || !s) return [];
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
};

export function rowToWord(r: Record<string, unknown>): Word {
  return { ...(r as unknown as Word), synonyms: arr(r.synonyms), antonyms: arr(r.antonyms) };
}

export const WORD_SELECT = `
  SELECT w.*, COALESCE(p.status,'new') AS status,
    (SELECT b.title || CASE WHEN s.page IS NOT NULL THEN ' (p. ' || s.page || ')' ELSE '' END
       FROM word_sources s JOIN books b ON b.id = s.book_id WHERE s.word_id = w.id LIMIT 1) AS source
  FROM words w LEFT JOIN progress p ON p.word_id = w.id`;
