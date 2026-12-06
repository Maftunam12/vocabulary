import fs from "node:fs/promises";
import type { RawPage } from "./parse";

export interface ReadResult { pages: RawPage[]; warnings: string[] }

export async function readPages(file: string, type: "pdf" | "docx" | "txt"): Promise<ReadResult> {
  const warnings: string[] = [];
  if (type === "txt") {
    const t = await fs.readFile(file, "utf8");
    const parts = t.split("\f");
    return {
      pages: parts.length > 1 ? parts.map((p, i) => ({ page: i + 1, text: p })) : [{ page: null, text: t }],
      warnings,
    };
  }
  if (type === "docx") {
    const m: any = await import("mammoth");
    const extract = m.extractRawText ?? m.default?.extractRawText;
    const r = await extract({ path: file });
    warnings.push("docx_no_pages");
    return { pages: [{ page: null, text: r.value as string }], warnings };
  }
  // PDF: text is rebuilt line by line from positioned text items.
  // @ts-ignore - resolved at runtime by Node (see next.config.js externals)
  const pdfjs: any = await import(/* webpackIgnore: true */ "pdfjs-dist/legacy/build/pdf.mjs");
  const data = new Uint8Array(await fs.readFile(file));
  const doc = await pdfjs.getDocument({ data, useSystemFonts: true, isEvalSupported: false }).promise;
  const pages: RawPage[] = [];
  let chars = 0;
  for (let n = 1; n <= doc.numPages; n++) {
    const content = await (await doc.getPage(n)).getTextContent();
    const lines: string[] = [];
    let line = "";
    let lastY: number | null = null;
    let lastEnd = 0;
    for (const it of content.items as any[]) {
      if (typeof it.str !== "string") continue;
      const x = it.transform[4];
      const y = it.transform[5];
      if (lastY !== null && Math.abs(y - lastY) > 2) {
        lines.push(line);
        line = "";
        lastEnd = 0;
      } else if (line && x - lastEnd > (it.height || 10) * 0.15 && !line.endsWith(" ") && !it.str.startsWith(" ")) {
        line += " ";
      }
      line += it.str;
      lastY = y;
      lastEnd = x + it.width;
    }
    if (line) lines.push(line);
    const text = lines.join("\n");
    chars += text.length;
    pages.push({ page: n, text });
  }
  if (doc.numPages > 0 && chars / doc.numPages < 40) warnings.push("pdf_scanned");
  return { pages, warnings };
}
