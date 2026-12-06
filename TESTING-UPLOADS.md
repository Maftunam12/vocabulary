# How to test PDF, DOCX and TXT uploads

Test files are in the `samples` folder. They were written for this app (not from a real book).
All three contain the same 8 words, so after the first upload the others will show **"already existed (merged)"** – that is the duplicate protection working.

To see "8 new words" again for each file: stop the app (Ctrl+C), delete the `data` folder, start again.

## 1. TXT
1. Open **Books**. Choose `samples/sample-book.txt` (click the box or drag the file into it).
2. Expected result box: **8 entries found, 8 new words added, 8 entries with a level**.
3. Click **Review extracted words**. You should see apple, book, house (A1), borrow, crowded, journey (A2), achieve, reliable (B1), each with definition, example, IPA and a "needs check" label.

## 2. DOCX
1. Delete the `data` folder first (see above) if you want to see new words.
2. Upload `samples/sample-book.docx`.
3. Expected: 8 entries, levels A1/A2/B1, and a yellow warning that **DOCX has no page numbers**.

## 3. PDF
1. Upload `samples/sample-book.pdf`.
2. Expected: 8 entries, **2 pages read**. In Vocabulary, "crowded" should show page 2 under the book name.
3. A scanned PDF (pictures of pages) will show a warning – OCR is not supported yet.

## 4. Add Uzbek translations
1. **Vocabulary → Import CSV** → choose `samples/sample-dictionary.csv` → Import.
2. Expected: **updated 8, added 0**. Words now show Uzbek translations. (The sample translations are only for testing – check them before real study.)

## 5. Try learning
1. **Practice** → choose level **A1** → try each of the 8 modes. Multiple choice needs at least 4 different translations in the database (use "Mixed levels" with the sample data).
2. **Review** → choose a level → Start review. **Dashboard** should show your answers, accuracy and streak.

## 6. Test with your own book
1. Upload a PDF/DOCX of a vocabulary book. If it reports "No entries recognised", the layout is different from the formats the app expects:
   `word /ipa/ noun definition. Example sentence.`  or  `word – definition`.
2. Send me the text of 1–2 pages (copy and paste) and I will adapt the extraction.
