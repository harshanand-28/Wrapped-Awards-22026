import { describe, expect, it } from "vitest";
import { checkImage, sniffImage } from "@/lib/extraction/image-file";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
const WEBP = new Uint8Array([...Buffer.from("RIFF"), 0, 0, 0, 0, ...Buffer.from("WEBP")]);
const SVG = new Uint8Array(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'>"));

describe("screenshot validation", () => {
  it("identifies real formats from magic bytes", () => {
    expect(sniffImage(PNG)).toBe("png");
    expect(sniffImage(JPG)).toBe("jpeg");
    expect(sniffImage(WEBP)).toBe("webp");
    expect(sniffImage(SVG)).toBeNull();
  });

  it("rejects disguised, oversized, empty or unsupported files", () => {
    expect(checkImage({ name: "x.png", type: "image/png", size: 100 }, SVG)).toMatchObject({ ok: false });
    expect(checkImage({ name: "x.png", type: "image/png", size: 11 * 1024 * 1024 }, PNG)).toMatchObject({ ok: false });
    expect(checkImage({ name: "x.png", type: "image/png", size: 0 }, PNG)).toMatchObject({ ok: false });
    expect(checkImage({ name: "x.gif", type: "image/gif", size: 10 }, PNG)).toMatchObject({ ok: false });
    expect(checkImage({ name: "x.jpg", type: "image/jpeg", size: 2048 }, JPG)).toEqual({ ok: true, kind: "jpeg" });
  });
});
