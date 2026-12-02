// Copies the Tesseract OCR runtime into public/ so OCR runs entirely from our own
// origin: no third-party CDN requests, and screenshots never leave the device.
import { cpSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const out = join(process.cwd(), "public", "tesseract");
const tesseractDist = join(dirname(require.resolve("tesseract.js/package.json")), "dist");
const coreDir = dirname(require.resolve("tesseract.js-core/package.json"));
const langDir = dirname(require.resolve("@tesseract.js-data/eng/package.json"));

mkdirSync(join(out, "core"), { recursive: true });
mkdirSync(join(out, "lang"), { recursive: true });
cpSync(join(tesseractDist, "worker.min.js"), join(out, "worker.min.js"));
for (const f of ["tesseract-core-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js", "tesseract-core-relaxedsimd-lstm.wasm.js"]) {
  cpSync(join(coreDir, f), join(out, "core", f));
}
cpSync(join(langDir, "4.0.0_best_int", "eng.traineddata.gz"), join(out, "lang", "eng.traineddata.gz"));
if (!existsSync(join(out, "lang", "eng.traineddata.gz"))) throw new Error("OCR assets missing");
console.log("[ocr] assets copied to public/tesseract");
