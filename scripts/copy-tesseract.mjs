// Copies the OCR engine files into public/tesseract so the app serves them itself
// (no outside CDN, works offline after the first load). Runs after "npm install".
import { copyFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const out = "public/tesseract";
mkdirSync(out, { recursive: true });
const files = [
  ["node_modules/tesseract.js/dist/worker.min.js", "worker.min.js"],
  ["node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js", "tesseract-core-lstm.wasm.js"],
  ["node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js"],
  ["node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js", "tesseract-core-relaxedsimd-lstm.wasm.js"],
  ["node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", "eng.traineddata.gz"],
];
for (const [from, to] of files) {
  if (!existsSync(from)) {
    console.warn(`[copy-tesseract] missing ${from}`);
    continue;
  }
  copyFileSync(from, join(out, to));
}
console.log("[copy-tesseract] OCR files copied to public/tesseract");
