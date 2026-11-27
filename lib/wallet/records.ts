export const recordKinds = {
  document: "Document",
  report: "Report",
  prescription: "Prescription",
} as const;

export const fileExtensions = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

export type RecordKind = keyof typeof recordKinds;
export type FileType = keyof typeof fileExtensions;

export const walletBucket = "cairn-records";
export const maxFileBytes = 6 * 1024 * 1024;
export const maxPages = 40;
export const maxTextLength = 80_000;
export const privateHeaders = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "same-origin",
  "X-Robots-Tag": "noindex, nofollow",
};

export function isFileType(value: string): value is FileType {
  return Object.hasOwn(fileExtensions, value);
}

export function isRecordId(value: string) {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

export function recordDate(value: string | null) {
  return value ? dateFormat.format(new Date(value)) : "Date unknown";
}

export function accessDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
  }).format(new Date(value)) + " IST";
}

export function hasAccessEnded(value: string) {
  return Date.parse(value) <= Date.now();
}
