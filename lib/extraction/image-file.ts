/** Screenshot upload validation (runs in the browser before any processing). */

export const IMAGE_LIMITS = { maxFiles: 6, maxBytes: 10 * 1024 * 1024, types: ["image/png", "image/jpeg", "image/webp"] } as const;

export type ImageCheck = { ok: true; kind: "png" | "jpeg" | "webp" } | { ok: false; reason: string };

/** Identifies the real format from the file's first bytes — the extension/MIME alone isn't trusted. */
export function sniffImage(header: Uint8Array): "png" | "jpeg" | "webp" | null {
  const b = header;
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "png";
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b.length >= 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "webp";
  return null;
}

export function checkImage(file: { name: string; type: string; size: number }, header: Uint8Array): ImageCheck {
  if (file.size === 0) return { ok: false, reason: `${file.name} is empty.` };
  if (file.size > IMAGE_LIMITS.maxBytes) return { ok: false, reason: `${file.name} is larger than 10 MB.` };
  if (!(IMAGE_LIMITS.types as readonly string[]).includes(file.type)) return { ok: false, reason: `${file.name} isn't a PNG, JPG or WebP image.` };
  const kind = sniffImage(header);
  if (!kind) return { ok: false, reason: `${file.name} doesn't look like a valid image.` };
  return { ok: true, kind };
}
