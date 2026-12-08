import { createHash } from "node:crypto";
import type { FileType } from "./records";

export async function inspectStoredOriginal(
  stream: ReadableStream<Uint8Array>, type: FileType, digest: string, maxBytes: number,
) {
  const reader = stream.getReader();
  const hash = createHash("sha256");
  const header = Buffer.alloc(12);
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.length > maxBytes) {
        await reader.cancel();
        return false;
      }
      if (size < header.length) header.set(value.subarray(0, header.length - size), size);
      size += value.length;
      hash.update(value);
    }
  } finally {
    reader.releaseLock();
  }
  const matchesType = {
    "application/pdf": size >= 5 && header.subarray(0, 5).equals(Buffer.from("%PDF-")),
    "image/jpeg": size >= 3 && header.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
    "image/png": size >= 8 && header.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
    "image/webp": size >= 12 && header.subarray(0, 4).equals(Buffer.from("RIFF"))
      && header.subarray(8, 12).equals(Buffer.from("WEBP")),
  };
  return matchesType[type] && hash.digest("hex") === digest;
}
