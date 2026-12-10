// @vitest-environment node
import { crc32 } from "node:zlib";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  detectLabelFormat,
  exifOrientation,
  inspectLabels,
  stripLabels,
  summarizeRemoved,
} from "@/lib/engine/ailabel";

/**
 * Real encoder output (sharp) with AI labels injected the way generators and
 * editors write them, so the tests exercise genuine container layouts.
 */

const XMP_AI = `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/"
 Iptc4xmpExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"/>
</rdf:RDF></x:xmpmeta>`;

const enc = (s: string): Uint8Array => new TextEncoder().encode(s);
const bytes = (...xs: number[]): Uint8Array => Uint8Array.from(xs);

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

function jpegSeg(marker: number, payload: Uint8Array): Uint8Array {
  const len = payload.length + 2;
  return concat(bytes(0xff, marker, len >> 8, len & 0xff), payload);
}

/** A C2PA manifest store as a JUMBF box, the shape carried in APP11/caBX/C2PA. */
const JUMBF = concat(
  bytes(0, 0, 0, 40),
  enc("jumbjumdc2pa"),
  enc("c2pa.ai_generated..."),
  new Uint8Array(4),
);

async function pixels(b: Uint8Array): Promise<Buffer> {
  return sharp(Buffer.from(b)).raw().toBuffer();
}

const base = () =>
  sharp({
    create: {
      width: 24,
      height: 16,
      channels: 3,
      background: { r: 200, g: 40, b: 90 },
    },
  });

describe("detectLabelFormat", () => {
  it("recognises containers by magic bytes", async () => {
    expect(detectLabelFormat(await base().jpeg().toBuffer())).toBe("jpeg");
    expect(detectLabelFormat(await base().png().toBuffer())).toBe("png");
    expect(detectLabelFormat(await base().webp().toBuffer())).toBe("webp");
    expect(detectLabelFormat(bytes(1, 2, 3))).toBe("other");
  });
});

describe("JPEG", () => {
  async function labelledJpeg(
    software = "Midjourney v6.1",
    orientation?: number,
  ): Promise<Uint8Array> {
    const ifd0: Record<string, string> = { Software: software };
    if (orientation) ifd0.Orientation = String(orientation);
    const src = new Uint8Array(
      await base()
        .jpeg({ quality: 90 })
        .withExif({ IFD0: ifd0 })
        .withXmp(XMP_AI)
        .toBuffer(),
    );
    // after SOI: add C2PA (APP11), IPTC (APP13) and a comment; then a trailer
    const iptc = concat(
      enc("Photoshop 3.0\0"),
      enc("8BIM"),
      enc("trainedAlgorithmicMedia"),
    );
    return concat(
      src.subarray(0, 2),
      jpegSeg(0xeb, concat(enc("JP"), JUMBF)),
      jpegSeg(0xed, iptc),
      jpegSeg(0xfe, enc("Generated with DALL-E")),
      src.subarray(2),
      enc("trailing c2pa junk"),
    );
  }

  it("reports every AI label and the generators named", async () => {
    const r = inspectLabels(await labelledJpeg());
    expect(r.format).toBe("jpeg");
    expect(r.aiLabelled).toBe(true);
    expect(r.blocks.map((b) => b.kind)).toEqual(
      expect.arrayContaining([
        "c2pa",
        "iptc",
        "comment",
        "exif",
        "xmp",
        "trailer",
      ]),
    );
    expect(r.generators).toEqual(
      expect.arrayContaining(["Midjourney", "DALL·E"]),
    );
  });

  it("removes the labels losslessly: identical scan data and pixels", async () => {
    const src = await labelledJpeg();
    const res = stripLabels(src, "ai")!;
    expect(res.format).toBe("jpeg");
    const after = inspectLabels(res.bytes);
    expect(after.aiLabelled).toBe(false);
    expect(after.blocks.filter((b) => b.kind !== "icc")).toEqual([]);
    expect(summarizeRemoved(res.removed)).toEqual([
      "C2PA",
      "XMP",
      "IPTC",
      "EXIF",
      "comment",
      "trailing data",
    ]);
    // the entropy-coded image data is copied byte for byte
    const sos = (b: Uint8Array) => {
      for (let i = 2; i < b.length - 1; i++)
        if (b[i] === 0xff && b[i + 1] === 0xda) return i;
      return -1;
    };
    const tail = (b: Uint8Array) =>
      Buffer.from(b.subarray(sos(b), b.lastIndexOf(0xd9) + 1));
    expect(tail(res.bytes).equals(tail(src))).toBe(true);
    expect((await pixels(res.bytes)).equals(await pixels(src))).toBe(true);
  });

  it("keeps camera EXIF in 'ai' scope when it names no generator", async () => {
    const src = new Uint8Array(
      await base()
        .jpeg()
        .withExif({ IFD0: { Make: "Canon", Model: "EOS R5" } })
        .withXmp(XMP_AI)
        .toBuffer(),
    );
    const res = stripLabels(src, "ai")!;
    expect(res.kept.map((b) => b.kind)).toContain("exif");
    expect(res.removed.map((b) => b.kind)).toContain("xmp");
  });

  it("'all' scope drops all EXIF but re-writes the orientation alone", async () => {
    // sharp writes Orientation through withMetadata, not withExif
    const src = new Uint8Array(
      await base()
        .jpeg()
        .withMetadata({ orientation: 6 })
        .withExifMerge({ IFD0: { Make: "Canon" } })
        .toBuffer(),
    );
    expect((await sharp(Buffer.from(src)).metadata()).orientation).toBe(6);
    const res = stripLabels(src, "all")!;
    const exif = inspectLabels(res.bytes).blocks.filter(
      (b) => b.kind === "exif",
    );
    expect(exif).toHaveLength(1);
    expect(exif[0]!.size).toBeLessThan(40);
    const i = Buffer.from(res.bytes).indexOf("Exif\0\0");
    expect(exifOrientation(res.bytes.subarray(i + 6))).toBe(6);
    expect(Buffer.from(res.bytes).includes("Canon")).toBe(false);
    expect((await sharp(Buffer.from(res.bytes)).metadata()).orientation).toBe(
      6,
    );
  });

  it("returns null for a malformed JPEG so the caller re-encodes", () => {
    expect(stripLabels(bytes(0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff))).toBeNull();
  });
});

describe("PNG", () => {
  function chunk(type: string, data: Uint8Array): Uint8Array {
    const td = concat(enc(type), data);
    const len = data.length;
    const crc = crc32(td);
    return concat(
      bytes(len >>> 24, (len >> 16) & 255, (len >> 8) & 255, len & 255),
      td,
      bytes(crc >>> 24, (crc >> 16) & 255, (crc >> 8) & 255, crc & 255),
    );
  }

  async function labelledPng(): Promise<Uint8Array> {
    const src = new Uint8Array(await base().png().toBuffer());
    const ihdrEnd = 8 + 25;
    return concat(
      src.subarray(0, ihdrEnd),
      chunk(
        "tEXt",
        enc("parameters\0a cat, Steps: 20, Sampler: Euler a, CFG scale: 7"),
      ),
      chunk("iTXt", concat(enc("XML:com.adobe.xmp\0\0\0\0\0"), enc(XMP_AI))),
      chunk("tEXt", enc('prompt\0{"3": {"class_type": "KSampler"}}')),
      chunk("caBX", JUMBF),
      src.subarray(ihdrEnd),
    );
  }

  it("detects generation parameters, XMP and C2PA", async () => {
    const r = inspectLabels(await labelledPng());
    expect(r.aiLabelled).toBe(true);
    expect(r.generators).toEqual(
      expect.arrayContaining(["Stable Diffusion", "ComfyUI"]),
    );
    expect(r.blocks.map((b) => b.kind)).toEqual(
      expect.arrayContaining(["text", "xmp", "c2pa"]),
    );
  });

  it("strips them and keeps the image chunks identical", async () => {
    const src = await labelledPng();
    const res = stripLabels(src, "ai")!;
    expect(inspectLabels(res.bytes).blocks).toEqual([]);
    expect((await pixels(res.bytes)).equals(await pixels(src))).toBe(true);
    const idat = (b: Uint8Array) =>
      Buffer.from(b).subarray(Buffer.from(b).indexOf("IDAT") - 4);
    expect(idat(res.bytes).equals(idat(src))).toBe(true);
  });
});

describe("WebP", () => {
  async function labelledWebp(): Promise<Uint8Array> {
    const src = new Uint8Array(
      await base()
        .webp({ lossless: true })
        .withExif({ IFD0: { Software: "Adobe Firefly" } })
        .withXmp(XMP_AI)
        .toBuffer(),
    );
    const c2pa = concat(
      enc("C2PA"),
      bytes(JUMBF.length & 255, (JUMBF.length >> 8) & 255, 0, 0),
      JUMBF,
    );
    const out = concat(src, c2pa);
    const size = out.length - 8;
    out.set(
      bytes(size & 255, (size >> 8) & 255, (size >> 16) & 255, size >>> 24),
      4,
    );
    return out;
  }

  it("removes EXIF, XMP and C2PA chunks and fixes the VP8X flags", async () => {
    const src = await labelledWebp();
    const before = inspectLabels(src);
    expect(before.aiLabelled).toBe(true);
    expect(before.generators).toContain("Adobe Firefly");
    const res = stripLabels(src, "ai")!;
    expect(inspectLabels(res.bytes).blocks).toEqual([]);
    const vp8x = Buffer.from(res.bytes).indexOf("VP8X");
    expect(res.bytes[vp8x + 8]! & 0x0c).toBe(0);
    expect(new DataView(res.bytes.buffer).getUint32(4, true)).toBe(
      res.bytes.length - 8,
    );
    expect((await pixels(res.bytes)).equals(await pixels(src))).toBe(true);
  });
});

describe("orientation under removal (PNG and WebP)", () => {
  const rotated = (fmt: "png" | "webp", ifd0: Record<string, string>) =>
    base()
      [fmt](fmt === "webp" ? { lossless: true } : {})
      .withMetadata({ orientation: 6 })
      .withExifMerge({ IFD0: ifd0 })
      .toBuffer()
      .then((b) => new Uint8Array(b));

  for (const fmt of ["png", "webp"] as const) {
    it(`${fmt}: 'all' scope drops EXIF but re-writes the orientation alone`, async () => {
      const src = await rotated(fmt, { Make: "Canon" });
      expect((await sharp(Buffer.from(src)).metadata()).orientation).toBe(6);
      const res = stripLabels(src, "all")!;
      expect(res.format).toBe(fmt);
      const exif = inspectLabels(res.bytes).blocks.filter(
        (b) => b.kind === "exif",
      );
      expect(exif).toHaveLength(1);
      expect(exif[0]!.size).toBeLessThan(40);
      expect(Buffer.from(res.bytes).includes("Canon")).toBe(false);
      const meta = await sharp(Buffer.from(res.bytes)).metadata();
      expect(meta.orientation).toBe(6);
      expect((await pixels(res.bytes)).equals(await pixels(src))).toBe(true);
    });

    it(`${fmt}: 'ai' scope keeps the orientation when it drops labelled EXIF`, async () => {
      const src = await rotated(fmt, { Software: "Midjourney v6.1" });
      const res = stripLabels(src, "ai")!;
      expect(res.removed.map((b) => b.kind)).toContain("exif");
      expect(Buffer.from(res.bytes).includes("Midjourney")).toBe(false);
      expect((await sharp(Buffer.from(res.bytes)).metadata()).orientation).toBe(
        6,
      );
    });

    it(`${fmt}: adds no EXIF when the orientation is already upright`, async () => {
      const src = new Uint8Array(
        await base()
          [fmt]()
          .withExif({ IFD0: { Make: "Canon" } })
          .toBuffer(),
      );
      const res = stripLabels(src, "all")!;
      expect(
        inspectLabels(res.bytes).blocks.filter((b) => b.kind === "exif"),
      ).toEqual([]);
    });
  }
});

describe("unsupported containers", () => {
  it("returns null so the caller falls back to re-encoding", async () => {
    const gif = new Uint8Array(await base().gif().toBuffer());
    expect(stripLabels(gif)).toBeNull();
    expect(inspectLabels(gif).format).toBe("gif");
  });
});
