export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type Level = (typeof LEVELS)[number];
export type Status = "new" | "learning" | "difficult" | "almost" | "mastered";
export const STATUSES: Status[] = ["new", "learning", "difficult", "almost", "mastered"];

export interface Word {
  id: number;
  headword: string;
  uz_translation: string | null;
  definition: string | null;
  ipa: string | null;
  part_of_speech: string | null;
  example: string | null;
  synonyms: string[];
  antonyms: string[];
  cefr_level: Level | null;
  cefr_source: "wordlist" | "book" | "manual" | null;
  is_favorite: number;
  needs_review: number;
  status: Status;
  source: string | null;
}

export interface Book {
  id: number;
  title: string;
  file_name: string;
  file_type: string;
  page_count: number | null;
  status: string;
  created_at: string;
  word_count: number;
}

export interface LevelStat { level: Level | "none"; total: number; learned: number }
export interface Stats {
  books: number;
  words: number;
  learned: number;
  remaining: number;
  needsReview: number;
  missingTranslation: number;
  currentLevel: Level | null;
  streak: number;
  accuracy: number | null;
  answersTotal: number;
  dailyGoal: number;
  todayWords: number;
  dueCount: number;
  newCount: number;
  weekly: { day: string; correct: number; wrong: number }[];
  statuses: Record<Status, number>;
  levels: LevelStat[];
}
