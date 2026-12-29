import type { Page } from "@playwright/test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

/**
 * The text of each page the browser prints of this one, as its own print
 * command does: on A4, or on paper of another `height`.
 */
export async function printout(page: Page, height = "297mm") {
  const data = await page.pdf({
    width: "210mm",
    height,
    margin: { top: "10mm", right: "10mm", bottom: "10mm", left: "10mm" },
  });
  const task = getDocument({ data: new Uint8Array(data) });
  const pdf = await task.promise;
  const pages: string[] = [];
  for (let number = 1; number <= pdf.numPages; number++) {
    const { items } = await (await pdf.getPage(number)).getTextContent();
    const text = items
      .map((item) => ("str" in item ? item.str + (item.hasEOL ? " " : "") : ""))
      .join("");
    pages.push(text.replace(/\s+/g, " ").trim());
  }
  await task.destroy();
  return pages;
}
