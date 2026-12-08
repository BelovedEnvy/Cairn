import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { inspectStoredOriginal } from "../lib/wallet/file-signature.ts";

test("stored uploads must match a permitted signature, size, and original digest", async () => {
  const pdf = new TextEncoder().encode("%PDF-1.7\nsynthetic");
  const disguised = new TextEncoder().encode("synthetic plain text");
  const digest = bytes => createHash("sha256").update(bytes).digest("hex");
  const stream = bytes => new ReadableStream({
    start(controller) {
      controller.enqueue(bytes.subarray(0, 2));
      controller.enqueue(bytes.subarray(2));
      controller.close();
    },
  });
  assert.equal(await inspectStoredOriginal(stream(pdf), "application/pdf", digest(pdf), pdf.length), true);
  assert.equal(await inspectStoredOriginal(stream(disguised), "application/pdf", digest(disguised), 100), false);
  assert.equal(await inspectStoredOriginal(stream(pdf), "image/png", digest(pdf), 100), false);
  assert.equal(await inspectStoredOriginal(stream(pdf), "application/pdf", digest(disguised), 100), false);
  assert.equal(await inspectStoredOriginal(stream(pdf), "application/pdf", digest(pdf), pdf.length - 1), false);
});
