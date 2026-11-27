import { copyFile, cp, mkdir, readdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const modules = new URL("../node_modules/", import.meta.url);
const output = new URL("../public/wallet-assets/", import.meta.url);
await mkdir(output, { recursive: true });
const pdf = new URL("pdfjs-dist/", modules);
await copyFile(new URL("build/pdf.worker.min.mjs", pdf), new URL("pdf.worker.min.mjs", output));
await copyFile(new URL("LICENSE", pdf), new URL("pdfjs-license.txt", output));
for (const folder of ["cmaps", "standard_fonts", "wasm", "iccs"]) {
  await cp(new URL(folder, pdf), new URL(folder, output), { recursive: true });
}

const ocr = new URL("ocr/", output);
await mkdir(ocr, { recursive: true });
await copyFile(new URL("tesseract.js/dist/worker.min.js", modules), new URL("worker.min.js", ocr));
await copyFile(new URL("tesseract.js/LICENSE.md", modules), new URL("tesseract-license.txt", ocr));
await copyFile(new URL("@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", modules), new URL("eng.traineddata.gz", ocr));

const tesseractRequire = createRequire(require.resolve("tesseract.js"));
const core = dirname(tesseractRequire.resolve("tesseract.js-core"));
for (const file of await readdir(core)) {
  if (/^tesseract-core.*-lstm\.wasm(?:\.js)?$/.test(file)) {
    await copyFile(join(core, file), new URL(file, ocr));
  }
}
await copyFile(join(core, "LICENSE"), new URL("tesseract-core-license.txt", ocr));
