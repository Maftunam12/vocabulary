/**
 * Smoke tests. Run with:  npm test
 * Uses a temporary database and upload folder, so your real data is never touched.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

let passed = 0;
let skipped = 0;
const failures: string[] = [];
async function test(name: string, fn: () => void | Promise<void>) {
  try { await fn(); passed++; console.log("  ✔", name); }
  catch (e) { failures.push(name); console.log("  ✘", name, "\n     ", (e as Error).message); }
}
const skip = (name: string, why: string) => { skipped++; console.log("  ○ SKIPPED", name, "-", why); };

async function main() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "svm-"));
  process.env.DB_PATH = path.join(tmp, "test.db");
  process.env.UPLOAD_DIR = path.join(tmp, "uploads");
  const samples = path.join(process.cwd(), "samples");

  const { parsePages } = await import("@/lib/parse");
  const { parseCsv, mapHeader } = await import("@/lib/csv");
  const check = await import("@/lib/check");
  const { review } = await import("@/lib/srs");
  const { readPages } = await import("@/lib/extract");
  const { dict } = await import("@/lib/i18n");

  console.log("\nLogic");
  await test("parser reads word/IPA/POS/definition/example/level/page", () => {
    const txt = fs.readFileSync(path.join(samples, "sample-book.txt"), "utf8");
    const r = parsePages([{ page: 7, text: txt }]);
    assert.equal(r.format, "pos");
    assert.equal(r.entries.length, 8);
    const a = r.entries[0];
    assert.equal(a.headword, "apple"); assert.equal(a.pos, "noun"); assert.equal(a.ipa, "ˈæpl");
    assert.equal(a.level, "A1"); assert.equal(a.page, 7);
    assert.match(a.definition ?? "", /round fruit/); assert.match(a.example ?? "", /eat an apple/);
    assert.equal(r.entries[3].level, "A2"); assert.equal(r.entries[6].level, "B1");
  });
  await test("CSV: delimiter detection, quotes, header aliases", () => {
    const rows = parseCsv('word;uz;level\r\ncat;"mushuk, pishik";A1\r\n');
    assert.deepEqual(rows[1], ["cat", "mushuk, pishik", "A1"]);
    assert.deepEqual(mapHeader(["Word", "Uzbek", "CEFR"]), { headword: 0, uz: 1, level: 2 });
  });
  await test("translation check accepts alternatives, rejects wrong", () => {
    assert.ok(check.isTranslationCorrect("pishik", "mushuk, pishik"));
    assert.ok(check.isTranslationCorrect("Mushuk", "mushuk; pishik"));
    assert.ok(!check.isTranslationCorrect("it", "mushuk"));
    assert.ok(check.isSpellingCorrect(" Apple ", "apple"));
  });
  await test("fill-in-the-blank builds a gap", () => {
    const b = check.blankFor("She is reading a book.", "book");
    assert.equal(b?.text, "She is reading a _____.");
  });
  await test("sentence check basics", () => {
    assert.ok(check.checkSentence("Please borrow my pen today.", "borrow", null).ok);
    assert.ok(!check.checkSentence("borrow", "borrow", null).ok);
    assert.ok(!check.checkSentence("I like green tea.", "borrow", null).ok);
    assert.ok(!check.checkSentence("Can I borrow your pen?", "borrow", "Can I borrow your pen?").ok);
  });
  await test("spaced repetition: wrong returns soon, correct pushes out", () => {
    let s = { ease: 2.5, intervalDays: 0, streak: 0, correct: 0, wrong: 0 };
    s = review(s, true).state; assert.equal(s.intervalDays, 1);
    s = review(s, true).state; assert.equal(s.intervalDays, 3);
    const w = review(s, false); assert.ok(w.state.intervalDays < 0.01); assert.equal(w.state.streak, 0);
  });
  await test("translations: uz/en/ru have identical keys", () => {
    const k = (l: "uz" | "en" | "ru") => Object.keys(dict[l]).sort().join("|");
    assert.equal(k("uz"), k("en")); assert.equal(k("ru"), k("en"));
  });

  console.log("\nFile extraction");
  await test("TXT extraction", async () => {
    const r = await readPages(path.join(samples, "sample-book.txt"), "txt");
    assert.equal(parsePages(r.pages).entries.length, 8);
  });
  for (const [type, file] of [["docx", "sample-book.docx"], ["pdf", "sample-book.pdf"]] as const) {
    try {
      const r = await readPages(path.join(samples, file), type);
      await test(`${type.toUpperCase()} extraction (${file})`, () => {
        const res = parsePages(r.pages);
        assert.equal(res.entries.length, 8, `found ${res.entries.length} entries`);
        assert.equal(res.entries[0].headword, "apple");
        assert.equal(res.entries[3].level, "A2");
        if (type === "pdf") { assert.equal(r.pages.length, 2); assert.equal(res.entries[3].page, 2); }
      });
    } catch (e) {
      const msg = (e as Error).message;
      if (/Cannot find (module|package)|ERR_MODULE_NOT_FOUND/.test(msg)) skip(`${type.toUpperCase()} extraction`, "library not installed here");
      else { failures.push(`${type} extraction`); console.log("  ✘", `${type.toUpperCase()} extraction`, "\n     ", msg); }
    }
  }

  console.log("\nDatabase + API routes");
  const { db } = await import("@/lib/db");
  const { ingestBook } = await import("@/lib/ingest");
  const J = (url: string, method: string, body?: unknown) =>
    new Request("http://localhost" + url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = async (r: Response) => ({ status: r.status, body: await r.json() });

  await test("database tables exist", () => {
    const names = (db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]).map((r) => r.name);
    for (const t of ["books", "words", "word_sources", "word_lists", "word_list_items", "progress", "sessions", "answers", "settings"]) assert.ok(names.includes(t), t);
  });

  const books = await import("@/app/api/books/route");
  await test("upload TXT book via API, then re-upload merges (no duplicates)", async () => {
    const send = async () => {
      const fd = new FormData();
      fd.append("file", new File([fs.readFileSync(path.join(samples, "sample-book.txt"))], "sample-book.txt"));
      return data(await books.POST(new Request("http://localhost/api/books", { method: "POST", body: fd })));
    };
    const a = await send(); assert.equal(a.status, 201); assert.equal(a.body.added, 8); assert.equal(a.body.withLevel, 8);
    const b = await send(); assert.equal(b.body.added, 0); assert.equal(b.body.merged, 8);
    assert.equal((db.prepare("SELECT COUNT(*) n FROM words").get() as { n: number }).n, 8);
    const list = await data(await books.GET());
    assert.equal(list.body.length, 2);
  });
  await test("upload rejects wrong file type and fake PDF", async () => {
    const fd = new FormData(); fd.append("file", new File(["x"], "a.exe"));
    assert.equal((await books.POST(new Request("http://x", { method: "POST", body: fd }))).status, 415);
    const fd2 = new FormData(); fd2.append("file", new File(["not a pdf"], "a.pdf"));
    assert.equal((await books.POST(new Request("http://x", { method: "POST", body: fd2 }))).status, 415);
  });

  const imp = await import("@/app/api/import/route");
  await test("CSV import fills translations/IPA without creating duplicates", async () => {
    const fd = new FormData(); fd.append("file", new File([fs.readFileSync(path.join(samples, "sample-dictionary.csv"))], "d.csv"));
    const r = await data(await imp.POST(new Request("http://x", { method: "POST", body: fd })));
    assert.equal(r.body.updated, 8); assert.equal(r.body.added, 0);
    const w = db.prepare("SELECT uz_translation u, cefr_source s FROM words WHERE headword='apple'").get() as { u: string; s: string };
    assert.equal(w.u, "olma"); assert.equal(w.s, "book"); // level evidence from the book is kept
  });

  const words = await import("@/app/api/words/route");
  const wordId = await import("@/app/api/words/[id]/route");
  await test("words: add, duplicate blocked, search/filter, edit, delete", async () => {
    const add = await data(await words.POST(J("/api/words", "POST", { headword: "water", uz_translation: "suv", cefr_level: "A1", example: "Drink some water." })));
    assert.equal(add.status, 201);
    assert.equal((await words.POST(J("/api/words", "POST", { headword: "WATER" }))).status, 409);
    const q = await data(await words.GET(J("/api/words?q=wat&level=A1", "GET")));
    assert.equal(q.body.items.length, 1);
    const lv = await data(await words.GET(J("/api/words?level=A2", "GET"))); assert.equal(lv.body.total, 3);
    const rv = await data(await words.GET(J("/api/words?review=1", "GET"))); assert.equal(rv.body.total, 8);
    const p = await wordId.PATCH(J("/x", "PATCH", { uz_translation: "suv (ichimlik)", needs_review: false, is_favorite: true }), { params: { id: String(add.body.id) } });
    assert.equal(p.status, 200);
    const fav = await data(await words.GET(J("/api/words?fav=1", "GET"))); assert.equal(fav.body.total, 1);
    const del = await wordId.DELETE(J("/x", "DELETE"), { params: { id: String(add.body.id) } }); assert.equal(del.status, 200);
  });

  const lists = await import("@/app/api/lists/route");
  const items = await import("@/app/api/lists/items/route");
  await test("personal lists: create, add word, filter by list, delete list keeps words", async () => {
    const l = await data(await lists.POST(J("/api/lists", "POST", { name: "Favorites A1" })));
    const apple = db.prepare("SELECT id FROM words WHERE headword='apple'").get() as { id: number };
    await items.POST(J("/x", "POST", { listId: l.body.id, wordId: apple.id }));
    const r = await data(await words.GET(J(`/api/words?list=${l.body.id}`, "GET"))); assert.equal(r.body.total, 1);
    await lists.DELETE(J(`/api/lists?id=${l.body.id}`, "DELETE"));
    assert.equal((db.prepare("SELECT COUNT(*) n FROM words").get() as { n: number }).n, 8);
  });

  const start = await import("@/app/api/practice/start/route");
  const ans = await import("@/app/api/practice/answer/route");
  const fin = await import("@/app/api/practice/finish/route");
  const hist = await import("@/app/api/history/route");
  const stats = await import("@/app/api/stats/route");
  const reset = await import("@/app/api/reset/route");
  await test("practice: start session for every mode, answers update spaced repetition", async () => {
    for (const mode of ["mc", "translate", "spell", "blank", "match", "listen", "sentence", "mix"]) {
      const r = await data(await start.POST(J("/api/practice/start", "POST", { mode, level: "mixed", count: 5 })));
      assert.equal(r.status, 200, `${mode}: ${JSON.stringify(r.body)}`);
      assert.ok(r.body.words.length > 0 && r.body.sessionId > 0, mode);
      if (mode === "mc") assert.ok(r.body.pool.length >= 4);
    }
    const s = await data(await start.POST(J("/x", "POST", { mode: "mc", level: "A1", count: 3 })));
    assert.equal(s.body.words.every((w: { cefr_level: string }) => w.cefr_level === "A1"), true, "levels must not be mixed");
    const wid = s.body.words[0].id;
    const a1 = await data(await ans.POST(J("/x", "POST", { sessionId: s.body.sessionId, wordId: wid, type: "mc", answer: "x", correct: false })));
    assert.equal(a1.status, 200);
    const p1 = db.prepare("SELECT * FROM progress WHERE word_id=?").get(wid) as { wrong_count: number; due_at: string };
    assert.equal(p1.wrong_count, 1);
    assert.match(p1.due_at, /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/);
    for (let i = 0; i < 3; i++) await ans.POST(J("/x", "POST", { sessionId: s.body.sessionId, wordId: wid, type: "mc", correct: true }));
    const p2 = db.prepare("SELECT * FROM progress WHERE word_id=?").get(wid) as { status: string; streak: number };
    assert.equal(p2.streak, 3); assert.equal(p2.status, "almost");
    await fin.POST(J("/x", "POST", { sessionId: s.body.sessionId }));
  });
  await test("practice: invalid level rejected; empty level reports no_words", async () => {
    assert.equal((await start.POST(J("/x", "POST", { mode: "mc", level: "Z9", count: 5 }))).status, 422);
    const r = await data(await start.POST(J("/x", "POST", { mode: "mc", level: "C2", count: 5 })));
    assert.equal(r.status, 404); assert.equal(r.body.code, "no_words");
  });
  await test("stats + history reflect practice", async () => {
    const st = await data(await stats.GET());
    assert.equal(st.body.words, 8); assert.equal(st.body.learned, 1); assert.equal(st.body.streak, 1);
    assert.equal(st.body.levels.length, 7);
    const h = await data(await hist.GET()); assert.ok(h.body.length >= 1);
  });
  await test("reset clears practice progress but keeps words", async () => {
    assert.equal((await reset.POST(J("/x", "POST", { confirm: true }))).status, 200);
    for (const t of ["progress", "answers", "sessions"]) assert.equal((db.prepare(`SELECT COUNT(*) n FROM ${t}`).get() as { n: number }).n, 0, t);
    assert.equal((db.prepare("SELECT COUNT(*) n FROM words").get() as { n: number }).n, 8);
  });
  const exp = await import("@/app/api/export/route");
  await test("CSV export contains header and words", async () => {
    const t = await (await exp.GET()).text();
    assert.ok(t.includes("word,uz,definition")); assert.ok(t.includes("apple,olma"));
  });

  console.log(`\n${passed} passed, ${failures.length} failed, ${skipped} skipped`);
  if (failures.length) { console.log("FAILED:", failures.join("; ")); process.exit(1); }
}
main().catch((e) => { console.error(e); process.exit(1); });
