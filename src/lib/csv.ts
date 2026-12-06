export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const first = text.split(/\r?\n/, 1)[0] ?? "";
  const delim = [",", ";", "\t"]
    .map((d) => [d, first.split(d).length] as const)
    .sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else q = false;
      } else cell += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((x) => x.trim() !== "")) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== "")) rows.push(row);
  return rows;
}

export function toCsv(rows: (string | number | null)[][]): string {
  const esc = (v: string | number | null) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\r\n");
}

const ALIASES: Record<string, string[]> = {
  headword: ["headword", "word", "english", "en", "term"],
  uz: ["uz", "uzbek", "uz_translation", "uzbek_translation", "translation", "tarjima"],
  definition: ["definition", "meaning", "def"],
  ipa: ["ipa", "pronunciation", "phonetic"],
  pos: ["pos", "part_of_speech", "partofspeech"],
  example: ["example", "sentence", "example_sentence"],
  level: ["cefr", "level", "cefr_level"],
  synonyms: ["synonyms", "synonym"],
  antonyms: ["antonyms", "antonym"],
};

/** Maps the header row to canonical field names. */
export function mapHeader(header: string[]): Record<string, number> {
  const norm = header.map((h) => h.trim().toLowerCase().replace(/[\s-]+/g, "_"));
  const map: Record<string, number> = {};
  for (const [field, names] of Object.entries(ALIASES)) {
    const idx = norm.findIndex((h) => names.includes(h));
    if (idx >= 0) map[field] = idx;
  }
  return map;
}
