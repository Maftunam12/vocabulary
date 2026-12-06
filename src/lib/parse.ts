import { LEVELS, type Level } from "./types";
import { wordRegex } from "./check";

export interface RawPage { page: number | null; text: string }
export interface Entry {
  headword: string;
  ipa: string | null;
  pos: string | null;
  definition: string | null;
  example: string | null;
  level: Level | null; // only set when the book itself shows a CEFR heading
  page: number | null;
  context: string;
}
export type ParseFormat = "pos" | "separator" | "none";

const POS_LONG =
  "noun|verb|adjective|adverb|preposition|conjunction|pronoun|determiner|exclamation|interjection|modal verb|phrasal verb|auxiliary verb|number|phrase|adj|adv|prep|conj|pron|det|exclam|interj";
const POS = `(?:[\\(\\[]\\s*(?:${POS_LONG}|n|v)\\.?\\s*[\\)\\]]|(?:${POS_LONG})\\b\\.?|[nv]\\.)`;
const HEAD = "[A-Za-z][A-Za-z'’-]*(?: [A-Za-z][A-Za-z'’-]*){0,2}?";
// headword [ipa] pos definition...   e.g. "abandon /əˈbændən/ verb to leave ..."
const ENTRY_POS = new RegExp(
  `^(${HEAD})\\s*(?:[\\/\\[]([^\\/\\]]{2,60})[\\/\\]])?\\s*(${POS})\\s*[:–—-]?\\s*(.+)$`,
  "i"
);
// headword - definition   /   headword: definition
const ENTRY_SEP = /^([a-z][a-z'’-]*(?: [a-z][a-z'’-]*){0,2})(?:\s[–—-]\s|:\s)\s*(.{8,})$/;

const STOP = new Set(
  "the a an of in on at and or but is are was were this that these those it he she we they you i use used see note also for with as by from when if to be not no yes".split(" ")
);

const POS_MAP: Record<string, string> = {
  n: "noun", noun: "noun", v: "verb", verb: "verb", adj: "adjective", adjective: "adjective",
  adv: "adverb", adverb: "adverb", prep: "preposition", preposition: "preposition",
  conj: "conjunction", conjunction: "conjunction", pron: "pronoun", pronoun: "pronoun",
  det: "determiner", determiner: "determiner", exclam: "exclamation", exclamation: "exclamation",
  interj: "interjection", interjection: "interjection",
};
function normPos(raw: string): string {
  const k = raw.toLowerCase().replace(/[()[\].]/g, "").trim();
  return POS_MAP[k] ?? k;
}
function normHead(h: string): string {
  const t = h.trim().replace(/\s+/g, " ");
  return /^[A-Z][a-z'’-]*(?: [a-z'’-]+)*$/.test(t) ? t[0].toLowerCase() + t.slice(1) : t;
}
function headOk(h: string): boolean {
  const first = h.toLowerCase().split(" ")[0];
  return h.length >= 2 && h.length <= 40 && !STOP.has(first);
}

function headingLevel(line: string): Level | null {
  if (line.split(" ").length > 6) return null;
  const m = line.match(/^(?:level|cefr|unit\s*\d*\s*[-–:]?)?\s*[:\-–]?\s*\b(A1|A2|B1|B2|C1|C2)\b/i);
  if (!m) return null;
  const lv = m[1].toUpperCase() as Level;
  return LEVELS.includes(lv) ? lv : null;
}

interface Head { headword: string; ipa: string | null; pos: string | null; rest: string }
function matchLine(line: string, kind: "pos" | "separator"): Head | null {
  if (kind === "pos") {
    const m = ENTRY_POS.exec(line);
    if (!m) return null;
    const headword = normHead(m[1]);
    if (!headOk(headword)) return null;
    return { headword, ipa: m[2]?.trim() || null, pos: normPos(m[3]), rest: m[4].trim() };
  }
  const m = ENTRY_SEP.exec(line);
  if (!m || !headOk(m[1])) return null;
  return { headword: m[1], ipa: null, pos: null, rest: m[2].trim() };
}

const MARK = /\s*(?:Examples?:|e\.g\.|E\.g\.|eg\.|►|▶|•|›|→|➔)\s*/;
const stripQuotes = (s: string) => s.replace(/^[‘'"“\s]+|[’'"”\s]+$/g, "");

export function splitDefinitionExample(text: string, headword: string) {
  const clean = text.replace(/\s+/g, " ").trim();
  const byMark = clean.split(MARK);
  if (byMark.length > 1 && byMark[0].trim()) {
    return { definition: byMark[0].trim(), example: stripQuotes(byMark.slice(1).join(" ")) || null };
  }
  const sentences = clean.split(/(?<=[.!?])\s+(?=[A-Z‘“"'])/);
  if (sentences.length > 1) {
    const re = wordRegex(headword);
    const idx = sentences.findIndex((s) => re.test(s));
    if (idx > 0) {
      return {
        definition: sentences.slice(0, idx).join(" "),
        example: stripQuotes(sentences.slice(idx).join(" ")),
      };
    }
  }
  return { definition: clean || null, example: null };
}

function run(pages: RawPage[], kind: "pos" | "separator"): Entry[] {
  const out: Entry[] = [];
  let level: Level | null = null;
  let cur: (Head & { level: Level | null; page: number | null; parts: string[] }) | null = null;
  const flush = () => {
    if (!cur) return;
    const text = cur.parts.join(" ");
    const { definition, example } = splitDefinitionExample(text, cur.headword);
    out.push({
      headword: cur.headword,
      ipa: cur.ipa,
      pos: cur.pos,
      definition: definition ? definition.slice(0, 500) : null,
      example: example ? example.slice(0, 400) : null,
      level: cur.level,
      page: cur.page,
      context: text.slice(0, 300),
    });
    cur = null;
  };
  for (const p of pages) {
    for (const raw of p.text.split(/\r?\n/)) {
      const line = raw.replace(/\s+/g, " ").trim();
      if (!line) { flush(); continue; }
      if (/^\d{1,4}$/.test(line)) continue; // bare page number
      const m = matchLine(line, kind);
      if (m) {
        flush();
        cur = { ...m, level, page: p.page, parts: [m.rest] };
        continue;
      }
      const lv = headingLevel(line);
      if (lv) { flush(); level = lv; continue; }
      if (cur && cur.parts.length < 6) cur.parts.push(line);
    }
    flush();
  }
  return out;
}

export function parsePages(pages: RawPage[]): { entries: Entry[]; format: ParseFormat } {
  const a = run(pages, "pos");
  if (a.length >= 5) return { entries: a, format: "pos" };
  const b = run(pages, "separator");
  if (b.length >= 5) return { entries: b, format: "separator" };
  const best = a.length >= b.length ? { entries: a, format: "pos" as const } : { entries: b, format: "separator" as const };
  return best.entries.length ? best : { entries: [], format: "none" };
}
