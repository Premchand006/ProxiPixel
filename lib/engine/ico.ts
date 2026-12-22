import type { RawImage } from "./types";

/**
 * ICO (Windows icon) container, read and write. Pure: works on bytes and
 * {@link RawImage}, so it is unit-testable in Node. The browser side (decoding
 * embedded PNGs, resizing for each icon size) lives in decode.ts / encode.ts.
 *
 * Layout: a 6-byte ICONDIR (reserved 0, type 1, count), then `count` 16-byte
 * ICONDIRENTRY records, then each image's bytes. An image is either a whole
 * PNG file (Vista and later) or a headerless BMP "DIB": BITMAPINFOHEADER with
 * a doubled height, an optional palette, the colour (XOR) rows, then a 1-bit
 * transparency (AND) mask. Both kinds of rows are stored bottom-up.
 */

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export interface IcoEntry {
  width: number;
  height: number;
  bitCount: number;
  offset: number;
  size: number;
}

/** The largest image in an icon: either embedded PNG bytes or decoded pixels. */
export type IcoImage =
  | { kind: "png"; bytes: Uint8Array; width: number; height: number }
  | { kind: "raw"; image: RawImage };

function isPng(b: Uint8Array): boolean {
  return PNG_SIG.every((v, i) => b[i] === v);
}

/** Read the ICONDIR entries. Throws if the bytes aren't an icon. */
export function readIcoEntries(bytes: Uint8Array): IcoEntry[] {
  if (bytes.length < 6) throw new Error("Not an ICO file");
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const reserved = dv.getUint16(0, true);
  const type = dv.getUint16(2, true);
  const count = dv.getUint16(4, true);
  if (reserved !== 0 || (type !== 1 && type !== 2) || count === 0) {
    throw new Error("Not an ICO file");
  }
  if (bytes.length < 6 + count * 16) throw new Error("Truncated ICO file");
  const entries: IcoEntry[] = [];
  for (let i = 0; i < count; i++) {
    const p = 6 + i * 16;
    const e: IcoEntry = {
      width: bytes[p] || 256,
      height: bytes[p + 1] || 256,
      bitCount: dv.getUint16(p + 6, true),
      size: dv.getUint32(p + 8, true),
      offset: dv.getUint32(p + 12, true),
    };
    if (e.offset + e.size > bytes.length || e.size === 0) {
      throw new Error("Truncated ICO file");
    }
    entries.push(e);
  }
  return entries;
}

/** Decode a BMP DIB as stored in an ICO (1/4/8/24/32-bit, uncompressed). */
export function decodeIcoDib(dib: Uint8Array): RawImage {
  const dv = new DataView(dib.buffer, dib.byteOffset, dib.byteLength);
  const headerSize = dv.getUint32(0, true);
  const w = dv.getInt32(4, true);
  const h = Math.abs(dv.getInt32(8, true)) / 2; // XOR + AND masks
  const bpp = dv.getUint16(14, true);
  const compression = dv.getUint32(16, true);
  const clrUsed = dv.getUint32(32, true);
  if (w <= 0 || h <= 0 || !Number.isInteger(h)) {
    throw new Error("Unsupported ICO image");
  }
  if (compression !== 0 || ![1, 4, 8, 24, 32].includes(bpp)) {
    throw new Error(`Unsupported ICO image (${bpp}-bit)`);
  }

  const paletteSize = bpp <= 8 ? clrUsed || 1 << bpp : 0;
  const palStart = headerSize;
  const xorStart = palStart + paletteSize * 4;
  const xorStride = Math.floor((bpp * w + 31) / 32) * 4;
  const andStart = xorStart + xorStride * h;
  const andStride = Math.floor((w + 31) / 32) * 4;
  if (xorStart + xorStride * h > dib.length) {
    throw new Error("Truncated ICO image");
  }
  const hasAnd = andStart + andStride * h <= dib.length;

  const data = new Uint8ClampedArray(w * h * 4);
  let anyAlpha = false;
  for (let y = 0; y < h; y++) {
    const row = xorStart + (h - 1 - y) * xorStride;
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      let r: number, g: number, b: number;
      let a = 255;
      if (bpp === 32 || bpp === 24) {
        const s = row + x * (bpp / 8);
        b = dib[s]!;
        g = dib[s + 1]!;
        r = dib[s + 2]!;
        if (bpp === 32) {
          a = dib[s + 3]!;
          if (a) anyAlpha = true;
        }
      } else {
        const bit = x * bpp;
        const byte = dib[row + (bit >> 3)]!;
        const idx = (byte >> (8 - bpp - (bit & 7))) & ((1 << bpp) - 1);
        const p = palStart + idx * 4;
        b = dib[p] ?? 0;
        g = dib[p + 1] ?? 0;
        r = dib[p + 2] ?? 0;
      }
      data[o] = r;
      data[o + 1] = g;
      data[o + 2] = b;
      data[o + 3] = a;
    }
  }

  // 32-bit icons carry real alpha. Everything else (and 32-bit icons whose
  // alpha bytes are all zero, written by old tools) uses the AND mask: 1 bits
  // are transparent.
  const useMask = hasAnd && (bpp !== 32 || !anyAlpha);
  if (useMask) {
    for (let y = 0; y < h; y++) {
      const row = andStart + (h - 1 - y) * andStride;
      for (let x = 0; x < w; x++) {
        const masked = (dib[row + (x >> 3)]! >> (7 - (x & 7))) & 1;
        data[(y * w + x) * 4 + 3] = masked ? 0 : 255;
      }
    }
  }
  return { width: w, height: h, data };
}

/** Pick the largest (then deepest) image in an icon and decode it. */
export function decodeIco(bytes: Uint8Array): IcoImage {
  const entries = readIcoEntries(bytes);
  const best = entries.reduce((a, b) => {
    const da = a.width * a.height;
    const db = b.width * b.height;
    return db > da || (db === da && b.bitCount > a.bitCount) ? b : a;
  });
  const body = bytes.subarray(best.offset, best.offset + best.size);
  if (isPng(body)) {
    return {
      kind: "png",
      bytes: body,
      width: best.width,
      height: best.height,
    };
  }
  return { kind: "raw", image: decodeIcoDib(body) };
}

/**
 * Build an ICO from PNG-encoded images (one per size, each at most 256px on
 * a side). PNG entries are supported by Windows Vista and later and by every
 * current browser.
 */
export function buildIco(
  images: ReadonlyArray<{ width: number; height: number; png: Uint8Array }>,
): Uint8Array<ArrayBuffer> {
  if (!images.length) throw new Error("No icon images");
  const headerLen = 6 + images.length * 16;
  const total = headerLen + images.reduce((n, i) => n + i.png.length, 0);
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint16(0, 0, true);
  dv.setUint16(2, 1, true);
  dv.setUint16(4, images.length, true);
  let offset = headerLen;
  images.forEach((img, i) => {
    if (img.width > 256 || img.height > 256) {
      throw new Error("ICO images are at most 256×256");
    }
    const p = 6 + i * 16;
    out[p] = img.width === 256 ? 0 : img.width;
    out[p + 1] = img.height === 256 ? 0 : img.height;
    out[p + 2] = 0; // no palette
    out[p + 3] = 0;
    dv.setUint16(p + 4, 1, true); // planes
    dv.setUint16(p + 6, 32, true); // bits per pixel
    dv.setUint32(p + 8, img.png.length, true);
    dv.setUint32(p + 12, offset, true);
    out.set(img.png, offset);
    offset += img.png.length;
  });
  return out;
}

/** Standard icon sizes written to an ICO, capped by the source's long edge. */
export function icoSizes(longEdge: number): number[] {
  const all = [16, 24, 32, 48, 64, 128, 256];
  const fit = all.filter((s) => s <= longEdge);
  return fit.length ? fit : [16];
}
