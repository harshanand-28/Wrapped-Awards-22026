"use client";

import { mergeExtractions, parseWrappedText, type ExtractedWrapped, type OcrLine } from "./parse-wrapped-text";

export type OcrProgress = { file: number; files: number; status: string; progress: number };

/**
 * Runs OCR entirely in the browser using a self-hosted Tesseract build
 * (public/tesseract). Images are never uploaded anywhere.
 */
export async function extractFromScreenshots(files: File[], onProgress: (p: OcrProgress) => void): Promise<{ result: ExtractedWrapped; text: string }> {
  const { createWorker, OEM } = await import("tesseract.js");
  let current = 0;
  const worker = await createWorker("eng", OEM.LSTM_ONLY, {
    workerPath: "/tesseract/worker.min.js",
    corePath: "/tesseract/core",
    langPath: `${window.location.origin}/tesseract/lang`,
    workerBlobURL: false,
    gzip: true,
    cacheMethod: "write",
    logger: (m) => onProgress({ file: current + 1, files: files.length, status: m.status, progress: m.progress ?? 0 }),
  });
  try {
    const parts: ExtractedWrapped[] = [];
    const texts: string[] = [];
    for (current = 0; current < files.length; current++) {
      const { data } = await worker.recognize(files[current], {}, { text: true, blocks: true });
      const lines: OcrLine[] = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.map((l) => ({ text: l.text, confidence: l.confidence / 100 }))));
      texts.push(data.text);
      parts.push(parseWrappedText(lines.length ? lines : data.text));
    }
    return { result: mergeExtractions(parts), text: texts.join("\n\n") };
  } finally {
    await worker.terminate();
  }
}
