import { extractPayslipFieldsFromText, type ParsedReceiptFields } from './receipt-text-parser';

export interface OcrExtractionOutput {
  rawText: string;
  fields: ParsedReceiptFields;
}

export async function readPayslipImageOcr(
  file: File,
  onProgress?: (progressPct: number) => void,
): Promise<OcrExtractionOutput> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('spa', 1, {
    logger: (msg) => {
      if (msg.status === 'recognizing text' && typeof msg.progress === 'number') {
        onProgress?.(Math.round(msg.progress * 100));
      }
    },
  });

  try {
    const {
      data: { text },
    } = await worker.recognize(file);
    return {
      rawText: text,
      fields: extractPayslipFieldsFromText(text),
    };
  } finally {
    await worker.terminate();
  }
}
