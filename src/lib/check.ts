/** Pure answer-checking helpers (safe to import on both client and server). */

export function norm(s: string): string {
  return s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[‘’ʻʼ`´′]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.!?,;:]+$/, "");
}

export function altTranslations(uz: string): string[] {
  const out = new Set<string>();
  const add = (s: string) => {
    const n = norm(s);
    if (n) out.add(n);
  };
  add(uz);
  for (const part of uz.split(/[;,/|]/)) {
    add(part);
    add(part.replace(/\(.*?\)/g, ""));
  }
  return [...out];
}

export const isTranslationCorrect = (input: string, uz: string) =>
  altTranslations(uz).includes(norm(input));

export const isSpellingCorrect = (input: string, word: string) => norm(input) === norm(word);

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Matches the headword plus simple inflections (runs, running, studied...). Heuristic only. */
export function wordRegex(headword: string): RegExp {
  const tokens = headword.trim().toLowerCase().split(/\s+/);
  const first = tokens[0];
  const stem = first.length >= 5 && /[ey]$/.test(first) ? first.slice(0, -1) : first;
  const rest = tokens.slice(1).map(esc).join("\\s+");
  const body = `${esc(stem)}[a-z]{0,4}` + (rest ? `\\s+${rest}` : "");
  return new RegExp(`\\b${body}\\b`, "i");
}

export function blankFor(example: string | null, headword: string) {
  if (!example) return null;
  const m = example.match(wordRegex(headword));
  if (!m) return null;
  return { text: example.replace(m[0], "_____"), answers: [m[0], headword] };
}

export type SentenceNote =
  | "missing_word" | "too_short" | "capital" | "punct" | "capital_i" | "spacing" | "copied";

export function checkSentence(input: string, headword: string, example: string | null) {
  const s = input.trim();
  const notes: SentenceNote[] = [];
  const hasWord = wordRegex(headword).test(s);
  const count = s.split(/\s+/).filter(Boolean).length;
  if (!hasWord) notes.push("missing_word");
  if (count < 4) notes.push("too_short");
  if (!/^[A-Z]/.test(s)) notes.push("capital");
  if (!/[.!?]$/.test(s)) notes.push("punct");
  if (/\bi\b/.test(s)) notes.push("capital_i");
  if (/\s{2,}|\s[,.!?]/.test(s)) notes.push("spacing");
  if (example && norm(s) === norm(example)) notes.push("copied");
  const ok = hasWord && count >= 4 && !notes.includes("copied");
  return { ok, notes };
}
