/**
 * Writes the SVG and ICO e2e fixtures. Run with
 * `node e2e/fixtures/generate-svg-ico.mjs`. Needs no dependencies: the ICO
 * reuses the committed sample.png as its large PNG entry and adds a 16×16
 * 32-bit bitmap entry, so the decoder's choice of the largest image is
 * exercised. The SVG has only a viewBox (no width/height), the case where
 * browsers report no intrinsic size.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const DIR = dirname(fileURLToPath(import.meta.url));
const out = (name) => join(DIR, name);

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 64">
  <defs>
    <linearGradient id="g" x1="0" x2="1">
      <stop offset="0" stop-color="#1e6bd6"/>
      <stop offset="1" stop-color="#e2483d"/>
    </linearGradient>
  </defs>
  <rect width="96" height="64" rx="8" fill="url(#g)"/>
  <circle cx="30" cy="32" r="16" fill="#fff" fill-opacity="0.85"/>
  <path d="M54 46 L70 18 L86 46 Z" fill="#ffd23f"/>
</svg>
`;
writeFileSync(out("sample.svg"), svg);

/** 16×16 32-bit BGRA DIB (doubled height) with an all-clear AND mask. */
function dib16() {
  const w = 16;
  const h = 16;
  const xor = w * 4 * h;
  const and = 4 * h; // 16 bits padded to 4 bytes per row
  const buf = Buffer.alloc(40 + xor + and);
  buf.writeUInt32LE(40, 0);
  buf.writeInt32LE(w, 4);
  buf.writeInt32LE(h * 2, 8);
  buf.writeUInt16LE(1, 12);
  buf.writeUInt16LE(32, 14);
  buf.writeUInt32LE(xor + and, 20);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = 40 + (y * w + x) * 4;
      buf[o] = 200; // B
      buf[o + 1] = x * 16; // G
      buf[o + 2] = y * 16; // R
      buf[o + 3] = 255;
    }
  }
  return buf;
}

const png = readFileSync(out("sample.png"));
const pngW = png.readUInt32BE(16);
const pngH = png.readUInt32BE(20);
const images = [
  { w: 16, h: 16, body: dib16() },
  { w: pngW, h: pngH, body: png },
];
const header = Buffer.alloc(6 + images.length * 16);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(images.length, 4);
let offset = header.length;
images.forEach((img, i) => {
  const p = 6 + i * 16;
  header[p] = img.w >= 256 ? 0 : img.w;
  header[p + 1] = img.h >= 256 ? 0 : img.h;
  header.writeUInt16LE(1, p + 4);
  header.writeUInt16LE(32, p + 6);
  header.writeUInt32LE(img.body.length, p + 8);
  header.writeUInt32LE(offset, p + 12);
  offset += img.body.length;
});
writeFileSync(
  out("sample.ico"),
  Buffer.concat([header, ...images.map((i) => i.body)]),
);

console.log("generated: sample.svg, sample.ico");
