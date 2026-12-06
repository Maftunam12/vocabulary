/**
 * Extension point for a dictionary API (not connected yet).
 * A provider returns only data it actually knows; the app never fills gaps with guesses.
 * Today, translations / IPA / CEFR levels come from CSV import (src/app/api/import).
 */
export interface DictionaryEntry {
  ipa?: string;
  partOfSpeech?: string;
  definition?: string;
  example?: string;
  synonyms?: string[];
  antonyms?: string[];
  uzTranslation?: string;
  cefr?: "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
}
export interface DictionaryProvider {
  name: string;
  lookup(headword: string): Promise<DictionaryEntry | null>;
}
export const providers: DictionaryProvider[] = []; // register a provider here later
