# Smart Vocabulary Master

Personal English vocabulary learning app (Next.js 14 · TypeScript · Tailwind · SQLite).
Interface: Uzbek (default), English, Russian. Light/dark mode. Phone, tablet and desktop layouts.

**New here?** Read `INSTALL-WINDOWS.md`, then `TESTING-UPLOADS.md`.

## Quick start
```bash
npm install
npm test          # self-check (uses a temporary database)
npm run dev       # open http://localhost:3000
```
Needs Node.js 20 or newer. Data: `data/vocab.db`, uploads: `data/uploads/` (override with `DB_PATH`, `UPLOAD_DIR`).

## What it does
- **Books**: upload PDF / DOCX / TXT. Entries like `abandon /əˈbændən/ verb to leave… Example.` or `word – definition` are extracted with page numbers. Duplicates are merged by headword.
- **CEFR levels** are set only from evidence: a level heading printed in the book (A1, B2…), the level you choose at upload, a CSV dictionary, or manual editing. Otherwise a word stays "Unclassified".
- **Uzbek translations / IPA** come from CSV import (`word,uz,ipa,level,pos,definition,example,synonyms,antonyms`). A dictionary API can be plugged in later (`src/lib/dictionary.ts`). Nothing is invented.
- **Vocabulary**: search, filters (level, status, list, favorites, needs-checking, missing translation), edit, delete, lists, CSV export.
- **Practice**: 8 modes (multiple choice, write translation, spelling, fill the blank, matching, listening, sentence building, random test). Levels are never mixed unless you choose "Mixed levels".
- **Review**: spaced repetition (New → Learning → Difficult → Almost learned → Mastered). Wrong answers return in ~10 minutes, correct ones after 1, 3, then growing days (max 180).
- **Dashboard**: totals, per-level progress, streak, accuracy, 7-day chart, daily goal. **History** and **Settings** (daily goal, language, theme, reset practice progress without deleting words).

## Folder structure
```
db/schema.sql  db/init.ts                   database schema and init script
samples/                                    test files (TXT, DOCX, PDF, CSV)
tests/smoke.test.ts                         npm test
src/lib/      db srs parse extract ingest csv check i18n words dictionary ...
src/app/api/  stats settings words lists books import export practice/* history reset
src/app/      dashboard, books, vocabulary, review, practice, history, settings
src/components/ Shell, Providers (language + theme), PracticeRunner (all 8 modes), ui
```

## Database
SQLite file created automatically on first start from `db/schema.sql` (`npm run db:init` does the same manually).
Tables: books, words, word_sources (book + page), word_lists, word_list_items, progress (spaced repetition), sessions, answers, settings.

## Deploy
Needs a Node server with a persistent disk (SQLite file + uploads): VPS, Docker, Railway/Fly.io with a volume.
Vercel-style serverless will not keep the database. Cloudflare D1 would need a different database layer.

## Known limits
- Scanned PDFs (images) are not readable (no OCR). DOCX has no page numbers.
- Extraction recognises the two layouts above; other layouts need an adapter.
- Sentence-building feedback is simple rule checking, not a grammar checker.
- Daily reminder is an on-screen banner only (no push notifications).
- Book Library (Oxford / Collins / Cambridge collections, per-book progress, units) is planned, not built yet.
