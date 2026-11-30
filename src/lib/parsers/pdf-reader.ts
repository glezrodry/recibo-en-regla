import { extractPayslipFieldsFromText, type ParsedReceiptFields } from './receipt-text-parser';

export interface PdfExtractionOutput {
  rawText: string;
  fields: ParsedReceiptFields;
  pageCount: number;
}

export async function readPayslipPdf(file: File): Promise<PdfExtractionOutput> {
  const pdfjs = await import('pdfjs-dist');
  const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  let fullText = '';
  const maxPages = Math.min(pdf.numPages, 4);

  for (let i = 1; i <= maxPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    // Group text items approximately by vertical Y position to preserve rows
    const rows = new Map<number, Array<{ x: number; str: string }>>();
    for (const item of textContent.items) {
      if ('str' in item && item.str.trim()) {
        const y = Math.round(item.transform[5] / 4) * 4;
        const x = item.transform[4];
        const bucket = rows.get(y) ?? [];
        bucket.push({ x, str: item.str });
        rows.set(y, bucket);
      }
    }

    const sortedYs = [...rows.keys()].sort((a, b) => b - a);
    for (const y of sortedYs) {
      const lineItems = rows.get(y)!.sort((a, b) => a.x - b.x);
      fullText += `${lineItems.map((it) => it.str).join(' ')}\n`;
    }
  }

  return {
    rawText: fullText,
    fields: extractPayslipFieldsFromText(fullText),
    pageCount: pdf.numPages,
  };
}
