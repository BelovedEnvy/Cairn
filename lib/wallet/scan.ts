import { isFileType, maxFileBytes, maxPages, maxTextLength } from "./records";

async function openPdf(file: File) {
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = "/wallet-assets/pdf.worker.min.mjs";
  return pdf.getDocument({
    data: await file.arrayBuffer(),
    cMapUrl: "/wallet-assets/cmaps/",
    standardFontDataUrl: "/wallet-assets/standard_fonts/",
    wasmUrl: "/wallet-assets/wasm/",
    iccUrl: "/wallet-assets/iccs/",
    enableXfa: false,
  });
}

export async function inspectFile(file: File) {
  if (!isFileType(file.type) || !file.size || file.size > maxFileBytes) {
    throw new Error("Choose a PDF, JPEG, PNG, or WebP file up to 6 MB.");
  }
  if (file.type !== "application/pdf") {
    const image = await createImageBitmap(file).catch(() => null);
    if (!image) throw new Error("This photo could not be opened. Choose a JPEG, PNG, or WebP image.");
    image.close();
    return 1;
  }

  const task = await openPdf(file);
  try {
    const { numPages } = await task.promise.catch(() => {
      throw new Error("This PDF could not be read. Choose an unlocked, valid PDF.");
    });
    if (numPages < 1 || numPages > maxPages) throw new Error("Choose a PDF with 1 to 40 pages.");
    return numPages;
  } finally {
    await task.destroy();
  }
}

export async function extractText(file: File, progress: (page: number, total: number) => void) {
  type Worker = Awaited<ReturnType<typeof import("tesseract.js")["createWorker"]>>;
  let worker: Worker | undefined;
  async function recognize(canvas: HTMLCanvasElement) {
    if (!worker) {
      const { createWorker, OEM } = await import("tesseract.js");
      worker = await createWorker("eng", OEM.LSTM_ONLY, {
        workerPath: "/wallet-assets/ocr/worker.min.js",
        corePath: "/wallet-assets/ocr",
        langPath: "/wallet-assets/ocr",
        workerBlobURL: false,
        cacheMethod: "none",
      });
    }
    const { data } = await worker.recognize(canvas);
    return data.text;
  }

  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Text extraction is unavailable in this browser.");
  let task: Awaited<ReturnType<typeof openPdf>> | undefined;
  try {
    if (file.type !== "application/pdf") {
      progress(1, 1);
      const image = await createImageBitmap(file);
      try {
        const scale = Math.min(1, 2400 / Math.max(image.width, image.height));
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        return (await recognize(canvas)).trim();
      } finally {
        image.close();
      }
    }

    task = await openPdf(file);
    const pdf = await task.promise;
    const text: string[] = [];
    let length = 0;
    for (let number = 1; number <= pdf.numPages && length < maxTextLength; number++) {
      progress(number, pdf.numPages);
      const page = await pdf.getPage(number);
      const content = await page.getTextContent();
      let pageText = content.items.map(item => "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "").join("").trim();
      if (pageText.length < 20) {
        const original = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: Math.min(3, 2400 / Math.max(original.width, original.height)) });
        canvas.width = Math.max(1, Math.ceil(viewport.width));
        canvas.height = Math.max(1, Math.ceil(viewport.height));
        await page.render({ canvas, viewport }).promise;
        pageText = (await recognize(canvas)).trim() || pageText;
      }
      text.push(pageText);
      length += pageText.length + 2;
      page.cleanup();
    }
    return text.join("\n\n");
  } finally {
    await Promise.allSettled([worker?.terminate(), task?.destroy()]);
    canvas.width = canvas.height = 0;
  }
}
