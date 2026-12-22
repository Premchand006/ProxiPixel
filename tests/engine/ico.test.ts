import { describe, expect, it } from "vitest";
import {
  buildIco,
  decodeIco,
  decodeIcoDib,
  icoSizes,
  readIcoEntries,
} from "@/lib/engine/ico";

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** A fake PNG body: just the signature plus a marker byte. */
const fakePng = (marker: number): Uint8Array =>
  new Uint8Array([...PNG_SIG, marker]);

/**
 * Build an ICO DIB: BITMAPINFOHEADER (doubled height), palette, XOR rows and
 * AND mask, both bottom-up. `rows` and `mask` are given top-down for clarity.
 */
function dib(opts: {
  w: number;
  h: number;
  bpp: number;
  palette?: number[][]; // [r,g,b]
  xorRowsTopDown: number[][]; // raw bytes per row, unpadded
  maskTopDown?: number[][]; // 0/1 per pixel
}): Uint8Array {
  const { w, h, bpp, palette = [], xorRowsTopDown, maskTopDown } = opts;
  const xorStride = Math.floor((bpp * w + 31) / 32) * 4;
  const andStride = Math.floor((w + 31) / 32) * 4;
  const out = new Uint8Array(
    40 + palette.length * 4 + xorStride * h + andStride * h,
  );
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 40, true);
  dv.setInt32(4, w, true);
  dv.setInt32(8, h * 2, true);
  dv.setUint16(12, 1, true);
  dv.setUint16(14, bpp, true);
  dv.setUint32(32, palette.length, true);
  let p = 40;
  for (const [r, g, b] of palette) {
    out[p++] = b!;
    out[p++] = g!;
    out[p++] = r!;
    out[p++] = 0;
  }
  const xorStart = p;
  xorRowsTopDown.forEach((row, y) => {
    out.set(row, xorStart + (h - 1 - y) * xorStride);
  });
  const andStart = xorStart + xorStride * h;
  maskTopDown?.forEach((row, y) => {
    row.forEach((bit, x) => {
      if (bit)
        out[andStart + (h - 1 - y) * andStride + (x >> 3)]! |= 0x80 >> (x & 7);
    });
  });
  return out;
}

/** Wrap images (PNG or DIB bytes) in an ICONDIR. */
function ico(
  images: { w: number; h: number; bpp: number; body: Uint8Array }[],
) {
  const header = 6 + images.length * 16;
  const total = header + images.reduce((n, i) => n + i.body.length, 0);
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint16(2, 1, true);
  dv.setUint16(4, images.length, true);
  let off = header;
  images.forEach((img, i) => {
    const p = 6 + i * 16;
    out[p] = img.w === 256 ? 0 : img.w;
    out[p + 1] = img.h === 256 ? 0 : img.h;
    dv.setUint16(p + 6, img.bpp, true);
    dv.setUint32(p + 8, img.body.length, true);
    dv.setUint32(p + 12, off, true);
    out.set(img.body, off);
    off += img.body.length;
  });
  return out;
}

describe("decodeIcoDib", () => {
  it("reads 32-bit BGRA with its own alpha, bottom-up", () => {
    const raw = decodeIcoDib(
      dib({
        w: 2,
        h: 2,
        bpp: 32,
        // top row: red opaque, green half; bottom row: blue opaque, clear
        xorRowsTopDown: [
          [0, 0, 255, 255, 0, 255, 0, 128],
          [255, 0, 0, 255, 0, 0, 0, 0],
        ],
        maskTopDown: [
          [1, 1],
          [1, 1],
        ], // ignored: alpha is present
      }),
    );
    expect(raw.width).toBe(2);
    expect(raw.height).toBe(2);
    expect([...raw.data]).toEqual([
      255, 0, 0, 255, 0, 255, 0, 128, 0, 0, 255, 255, 0, 0, 0, 0,
    ]);
  });

  it("falls back to the AND mask when 32-bit alpha is all zero", () => {
    const raw = decodeIcoDib(
      dib({
        w: 2,
        h: 1,
        bpp: 32,
        xorRowsTopDown: [[0, 0, 255, 0, 255, 0, 0, 0]],
        maskTopDown: [[0, 1]],
      }),
    );
    expect(raw.data[3]).toBe(255);
    expect(raw.data[7]).toBe(0);
  });

  it("reads 24-bit rows with padding and the AND mask", () => {
    const raw = decodeIcoDib(
      dib({
        w: 1,
        h: 2,
        bpp: 24,
        xorRowsTopDown: [
          [10, 20, 30],
          [40, 50, 60],
        ],
        maskTopDown: [[0], [1]],
      }),
    );
    expect([...raw.data]).toEqual([30, 20, 10, 255, 60, 50, 40, 0]);
  });

  it("reads 1-bit and 4-bit palette images", () => {
    const one = decodeIcoDib(
      dib({
        w: 3,
        h: 1,
        bpp: 1,
        palette: [
          [0, 0, 0],
          [255, 255, 255],
        ],
        xorRowsTopDown: [[0b10100000]],
        maskTopDown: [[0, 0, 1]],
      }),
    );
    expect([...one.data]).toEqual([
      255, 255, 255, 255, 0, 0, 0, 255, 255, 255, 255, 0,
    ]);

    const four = decodeIcoDib(
      dib({
        w: 2,
        h: 1,
        bpp: 4,
        palette: [
          [0, 0, 0],
          [1, 2, 3],
          [9, 8, 7],
        ],
        xorRowsTopDown: [[0x21]],
      }),
    );
    expect([...four.data]).toEqual([9, 8, 7, 255, 1, 2, 3, 255]);
  });

  it("rejects compressed or unusual bit depths", () => {
    const bad = dib({ w: 1, h: 1, bpp: 16, xorRowsTopDown: [[0, 0]] });
    expect(() => decodeIcoDib(bad)).toThrow(/16-bit/);
  });
});

describe("decodeIco", () => {
  it("picks the largest image and returns embedded PNG bytes as-is", () => {
    const small = dib({
      w: 1,
      h: 1,
      bpp: 32,
      xorRowsTopDown: [[0, 0, 0, 255]],
    });
    const file = ico([
      { w: 1, h: 1, bpp: 32, body: small },
      { w: 256, h: 256, bpp: 32, body: fakePng(7) },
      { w: 48, h: 48, bpp: 32, body: fakePng(3) },
    ]);
    const img = decodeIco(file);
    expect(img.kind).toBe("png");
    if (img.kind !== "png") return;
    expect(img.width).toBe(256);
    expect(img.bytes.at(-1)).toBe(7);
  });

  it("prefers the deeper image when sizes tie", () => {
    const shallow = dib({
      w: 1,
      h: 1,
      bpp: 24,
      xorRowsTopDown: [[1, 1, 1]],
    });
    const deep = dib({
      w: 1,
      h: 1,
      bpp: 32,
      xorRowsTopDown: [[2, 2, 2, 255]],
    });
    const img = decodeIco(
      ico([
        { w: 1, h: 1, bpp: 24, body: shallow },
        { w: 1, h: 1, bpp: 32, body: deep },
      ]),
    );
    expect(img.kind).toBe("raw");
    if (img.kind === "raw") expect(img.image.data[0]).toBe(2);
  });

  it("rejects files that aren't icons", () => {
    expect(() => decodeIco(new Uint8Array([1, 2, 3]))).toThrow();
    expect(() => decodeIco(new Uint8Array(PNG_SIG))).toThrow(/Not an ICO/);
  });
});

describe("buildIco", () => {
  it("writes a directory that reads back to the same images", () => {
    const pngs = [16, 32, 256].map((s, i) => ({
      width: s,
      height: s,
      png: fakePng(i),
    }));
    const out = buildIco(pngs);
    const entries = readIcoEntries(out);
    expect(entries.map((e) => e.width)).toEqual([16, 32, 256]);
    expect(entries.every((e) => e.bitCount === 32)).toBe(true);
    // 256 is stored as 0 in the size byte.
    expect(out[6 + 2 * 16]).toBe(0);
    entries.forEach((e, i) => {
      expect([...out.subarray(e.offset, e.offset + e.size)]).toEqual([
        ...fakePng(i),
      ]);
    });
    const largest = decodeIco(out);
    expect(largest.kind === "png" && largest.bytes.at(-1)).toBe(2);
  });

  it("refuses images over 256 px", () => {
    expect(() =>
      buildIco([{ width: 512, height: 512, png: fakePng(0) }]),
    ).toThrow(/256/);
  });
});

describe("icoSizes", () => {
  it("keeps standard sizes no larger than the source", () => {
    expect(icoSizes(1000)).toEqual([16, 24, 32, 48, 64, 128, 256]);
    expect(icoSizes(96)).toEqual([16, 24, 32, 48, 64]);
    expect(icoSizes(8)).toEqual([16]);
  });
});
