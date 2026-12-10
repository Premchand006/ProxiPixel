/**
 * AI-label metadata inspection and lossless removal.
 *
 * Platforms label an upload "Made with AI" (or "AI info") by reading provenance
 * metadata that generators and editors embed in the file:
 *
 * - C2PA Content Credentials, carried in JUMBF boxes (JPEG APP11, PNG `caBX`,
 *   WebP `C2PA`)
 * - the IPTC `DigitalSourceType` value `trainedAlgorithmicMedia`, written to
 *   XMP and to the IPTC block inside the Photoshop APP13 resource
 * - generator names in EXIF fields (Software, ImageDescription, UserComment)
 * - generation parameters in PNG text chunks (Stable Diffusion `parameters`,
 *   ComfyUI `prompt`/`workflow`, InvokeAI, NovelAI)
 *
 * Removal is structural: the container is re-written keeping only the parts a
 * decoder needs to show the same pixels (and colour profile), so the image data
 * is copied byte for byte and nothing is re-encoded. Detection exists only to
 * report what was found and to verify the output is clean.
 *
 * This cannot remove watermarks embedded in the pixels themselves (Google
 * SynthID and similar), and platforms may still classify an image as AI by
 * looking at it. It only removes what the file says about itself.
 *
 * Pure functions on Uint8Array: no DOM, so it runs and is tested in Node.
 */

export type LabelFormat =
  "jpeg" | "png" | "webp" | "avif" | "heic" | "gif" | "other";

export type BlockKind =
  | "c2pa"
  | "xmp"
  | "iptc"
  | "exif"
  | "text"
  | "comment"
  | "icc"
  | "trailer"
  | "other";

/** One metadata block found in a file. */
export interface MetaBlock {
  kind: BlockKind;
  /** Human-readable name, e.g. "C2PA Content Credentials". */
  label: string;
  /** Payload size in bytes. */
  size: number;
  /** True if the block marks the image as AI-generated or AI-edited. */
  ai: boolean;
  /** Generators named in the block, e.g. ["Midjourney"]. */
  generators: string[];
}

export interface LabelReport {
  format: LabelFormat;
  blocks: MetaBlock[];
  /** Union of generators named anywhere in the metadata. */
  generators: string[];
  /** True if any block carries an AI label. */
  aiLabelled: boolean;
}

/**
 * `ai`: remove every block that can carry an AI label (C2PA, XMP, IPTC, text
 * chunks, comments) plus EXIF only when it names a generator; camera EXIF is kept.
 * `all`: remove all metadata except the colour profile (and the EXIF
 * orientation, which is re-written alone so the photo does not rotate).
 *
 * Both scopes apply to JPEG, PNG and WebP. Other containers are re-encoded to
 * PNG by the caller, which removes all metadata, camera EXIF included,
 * whatever the scope.
 */
export type StripScope = "ai" | "all";

export interface StripResult {
  bytes: Uint8Array;
  format: LabelFormat;
  removed: MetaBlock[];
  kept: MetaBlock[];
}

// ---------------------------------------------------------------------------
// Signatures
// ---------------------------------------------------------------------------

/** Generator name -> substrings that identify it in metadata text. */
const GENERATORS: ReadonlyArray<[string, readonly string[]]> = [
  ["Midjourney", ["Midjourney", "midjourney"]],
  ["DALL·E", ["DALL-E", "DALL·E", "DALLE", "dall-e"]],
  ["ChatGPT", ["ChatGPT", "chatgpt.com"]],
  ["OpenAI", ["OpenAI", "openai.com"]],
  ["Google Gemini", ["Gemini", "gemini.google"]],
  ["Google Imagen", ["Imagen"]],
  ["Google SynthID", ["SynthID"]],
  ["Adobe Firefly", ["Firefly"]],
  ["Photoshop Generative Fill", ["Generative Fill", "generativeFill"]],
  [
    "Stable Diffusion",
    [
      "Stable Diffusion",
      "stable-diffusion",
      "StableDiffusion",
      "Steps: ",
      "Sampler: ",
      "CFG scale",
    ],
  ],
  ["ComfyUI", ["ComfyUI", "comfyui", '"class_type"']],
  ["InvokeAI", ["InvokeAI", "invokeai"]],
  ["NovelAI", ["NovelAI"]],
  ["Leonardo.Ai", ["Leonardo.Ai", "leonardo.ai"]],
  ["Ideogram", ["Ideogram", "ideogram.ai"]],
  ["Runway", ["RunwayML", "runwayml", "Runway Gen"]],
  ["Flux", ["FLUX.1", "black-forest-labs"]],
  ["Grok", ["Grok", "x.ai"]],
  ["Meta AI", ["Meta AI", "Imagine with Meta", "meta.ai"]],
  [
    "Microsoft Designer",
    ["Microsoft Designer", "Bing Image Creator", "Image Creator from Designer"],
  ],
  ["Canva Magic Media", ["Magic Media"]],
  ["Krea", ["krea.ai"]],
];

/** Markers that label an image as AI-made regardless of which generator. */
const AI_MARKERS: readonly string[] = [
  "trainedAlgorithmicMedia", // IPTC DigitalSourceType (also matches composite…)
  "algorithmicMedia",
  "c2pa.ai_generated",
  "c2pa.ai_training",
  "ai_generated",
  "AI generated",
  "AI-generated",
  "Made with AI",
];

/** PNG text-chunk keywords that hold generation parameters. */
const AI_TEXT_KEYWORDS: ReadonlySet<string> = new Set([
  "parameters",
  "prompt",
  "workflow",
  "invokeai_metadata",
  "invokeai_graph",
  "sd-metadata",
  "Dream",
  "generation_data",
  "negative_prompt",
  "AI",
]);

function latin1(b: Uint8Array, start = 0, end = b.length): string {
  let s = "";
  const stop = Math.min(end, b.length);
  for (let i = start; i < stop; i += 0x8000) {
    s += String.fromCharCode(...b.subarray(i, Math.min(stop, i + 0x8000)));
  }
  return s;
}

function scanText(text: string): { generators: string[]; ai: boolean } {
  const generators: string[] = [];
  for (const [name, needles] of GENERATORS) {
    if (needles.some((n) => text.includes(n))) generators.push(name);
  }
  const marker = AI_MARKERS.some((m) => text.includes(m));
  return { generators, ai: marker || generators.length > 0 };
}

function block(
  kind: BlockKind,
  label: string,
  payload: string,
  size: number,
  forceAi = false,
): MetaBlock {
  const { generators, ai } = scanText(payload);
  return { kind, label, size, ai: forceAi || ai, generators };
}

const u16be = (b: Uint8Array, o: number): number => (b[o]! << 8) | b[o + 1]!;
const u32be = (b: Uint8Array, o: number): number =>
  ((b[o]! << 24) | (b[o + 1]! << 16) | (b[o + 2]! << 8) | b[o + 3]!) >>> 0;
const u32le = (b: Uint8Array, o: number): number =>
  (b[o]! | (b[o + 1]! << 8) | (b[o + 2]! << 16) | (b[o + 3]! << 24)) >>> 0;
const ascii = (b: Uint8Array, o: number, n: number): string =>
  latin1(b, o, o + n);

function startsWith(b: Uint8Array, o: number, s: string): boolean {
  if (o + s.length > b.length) return false;
  for (let i = 0; i < s.length; i++)
    if (b[o + i] !== s.charCodeAt(i)) return false;
  return true;
}

function concat(parts: Uint8Array[]): Uint8Array {
  let n = 0;
  for (const p of parts) n += p.length;
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Format detection
// ---------------------------------------------------------------------------

export function detectLabelFormat(b: Uint8Array): LabelFormat {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)
    return "jpeg";
  if (startsWith(b, 0, "\x89PNG\r\n\x1a\n")) return "png";
  if (startsWith(b, 0, "RIFF") && startsWith(b, 8, "WEBP")) return "webp";
  if (startsWith(b, 0, "GIF8")) return "gif";
  if (startsWith(b, 4, "ftyp")) {
    const brand = ascii(b, 8, 4);
    if (brand.startsWith("avi")) return "avif";
    if (/^(heic|heix|hevc|hevx|mif1|msf1)$/.test(brand)) return "heic";
  }
  return "other";
}

/** MIME type for a format whose container this module can rewrite. */
export const LABEL_MIME: Partial<Record<LabelFormat, string>> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

// ---------------------------------------------------------------------------
// EXIF helpers
// ---------------------------------------------------------------------------

/** EXIF Orientation (1..8) from a TIFF block, or 1 if absent/invalid. */
export function exifOrientation(tiff: Uint8Array): number {
  if (tiff.length < 8) return 1;
  const le = tiff[0] === 0x49 && tiff[1] === 0x49;
  const r16 = (o: number): number =>
    le ? tiff[o]! | (tiff[o + 1]! << 8) : u16be(tiff, o);
  const r32 = (o: number): number => (le ? u32le(tiff, o) : u32be(tiff, o));
  const ifd = r32(4);
  if (ifd + 2 > tiff.length) return 1;
  const n = r16(ifd);
  for (let i = 0; i < n; i++) {
    const e = ifd + 2 + i * 12;
    if (e + 12 > tiff.length) break;
    if (r16(e) === 0x0112) {
      const v = r16(e + 8);
      return v >= 1 && v <= 8 ? v : 1;
    }
  }
  return 1;
}

/** A minimal little-endian TIFF block holding only the Orientation tag. */
function orientationTiff(orientation: number): Uint8Array {
  return Uint8Array.from([
    0x49,
    0x49,
    0x2a,
    0x00,
    0x08,
    0x00,
    0x00,
    0x00, // "II", 42, IFD0 at 8
    0x01,
    0x00, // one entry
    0x12,
    0x01,
    0x03,
    0x00,
    0x01,
    0x00,
    0x00,
    0x00, // 0x0112 SHORT x1
    orientation & 0xff,
    0x00,
    0x00,
    0x00,
    0x00,
    0x00,
    0x00,
    0x00, // no next IFD
  ]);
}

/** Orientation of a raw EXIF payload, with or without the "Exif\0\0" prefix. */
function payloadOrientation(d: Uint8Array): number {
  return exifOrientation(startsWith(d, 0, "Exif\0\0") ? d.subarray(6) : d);
}

let crcTable: Uint32Array | null = null;

/** CRC-32 (ISO 3309), as PNG chunks need. */
function crc32(b: Uint8Array): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++)
    c = crcTable[(c ^ b[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const be32 = (n: number): Uint8Array =>
  Uint8Array.from([n >>> 24, (n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff]);
const enc4 = (s: string): Uint8Array =>
  Uint8Array.from([0, 1, 2, 3], (i) => s.charCodeAt(i));
const le32 = (n: number): Uint8Array =>
  Uint8Array.from([n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, n >>> 24]);

// ---------------------------------------------------------------------------
// JPEG
// ---------------------------------------------------------------------------

interface JpegSeg {
  marker: number;
  start: number; // offset of 0xFF
  end: number; // offset after the segment
  payload: Uint8Array;
}

/** Marker segments before the first SOS, plus the scan data and any trailer. */
function parseJpeg(
  b: Uint8Array,
): { segs: JpegSeg[]; scanStart: number; scanEnd: number } | null {
  if (!(b[0] === 0xff && b[1] === 0xd8)) return null;
  const segs: JpegSeg[] = [];
  let o = 2;
  for (;;) {
    while (o < b.length && b[o] === 0xff && b[o + 1] === 0xff) o++; // fill bytes
    if (o + 4 > b.length || b[o] !== 0xff) return null;
    const marker = b[o + 1]!;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      o += 2; // standalone marker, no length
      continue;
    }
    if (marker === 0xd9) return null; // EOI before any scan
    const len = u16be(b, o + 2);
    if (len < 2 || o + 2 + len > b.length) return null;
    if (marker === 0xda) {
      // Scan data runs to EOI. Entropy-coded data never contains 0xFF followed
      // by anything but 0x00 or a restart/marker, so the first EOI ends it
      // (progressive files have further SOS/DHT segments before then).
      let p = o + 2 + len;
      for (; p + 1 < b.length; p++) {
        if (b[p] === 0xff && b[p + 1] === 0xd9) break;
      }
      const scanEnd = p + 1 < b.length ? p + 2 : b.length;
      return { segs, scanStart: o, scanEnd };
    }
    segs.push({
      marker,
      start: o,
      end: o + 2 + len,
      payload: b.subarray(o + 4, o + 2 + len),
    });
    o += 2 + len;
  }
}

function classifyJpeg(s: JpegSeg): MetaBlock | null {
  const p = s.payload;
  const m = s.marker;
  if (m === 0xe1) {
    if (startsWith(p, 0, "Exif\0"))
      return block("exif", "EXIF", latin1(p), p.length);
    if (
      startsWith(p, 0, "http://ns.adobe.com/xap/1.0/") ||
      startsWith(p, 0, "http://ns.adobe.com/xmp/extension/")
    )
      return block("xmp", "XMP metadata", latin1(p), p.length);
    return block("other", "APP1 data", latin1(p), p.length);
  }
  if (m === 0xe2) {
    if (startsWith(p, 0, "ICC_PROFILE\0"))
      return {
        kind: "icc",
        label: "ICC colour profile",
        size: p.length,
        ai: false,
        generators: [],
      };
    if (latin1(p, 0, 64).includes("jumb") || latin1(p, 0, 64).includes("JUMBF"))
      return block(
        "c2pa",
        "C2PA Content Credentials",
        latin1(p),
        p.length,
        true,
      );
    return block(
      "other",
      startsWith(p, 0, "MPF\0") ? "Multi-picture index" : "APP2 data",
      latin1(p),
      p.length,
    );
  }
  if (m === 0xeb)
    return block("c2pa", "C2PA Content Credentials", latin1(p), p.length, true);
  if (m === 0xed)
    return block("iptc", "IPTC / Photoshop data", latin1(p), p.length);
  if (m === 0xfe) return block("comment", "Comment", latin1(p), p.length);
  if (m >= 0xe3 && m <= 0xef && m !== 0xee)
    return block("other", `APP${m - 0xe0} data`, latin1(p), p.length);
  return null; // JFIF, Adobe, tables, frame headers: image data, not metadata
}

function inspectJpeg(b: Uint8Array): MetaBlock[] {
  const parsed = parseJpeg(b);
  if (!parsed) return [];
  const out: MetaBlock[] = [];
  for (const s of parsed.segs) {
    const c = classifyJpeg(s);
    if (c) out.push(c);
  }
  if (parsed.scanEnd < b.length) {
    const t = b.subarray(parsed.scanEnd);
    const txt = latin1(t, 0, Math.min(t.length, 1 << 20));
    out.push(
      block(
        "trailer",
        "Data after end of image",
        txt,
        t.length,
        txt.includes("jumb") || txt.includes("c2pa"),
      ),
    );
  }
  return out;
}

function stripJpeg(b: Uint8Array, scope: StripScope): StripResult | null {
  const parsed = parseJpeg(b);
  if (!parsed) return null;
  const parts: Uint8Array[] = [b.subarray(0, 2)];
  const removed: MetaBlock[] = [];
  const kept: MetaBlock[] = [];
  let orientation = 1;
  let exifKept = false;
  let insertAt = 1; // index in parts after which a rewritten EXIF goes
  for (const s of parsed.segs) {
    const c = classifyJpeg(s);
    const raw = b.subarray(s.start, s.end);
    if (!c) {
      parts.push(raw);
      if (s.marker === 0xe0 && insertAt === parts.length - 1)
        insertAt = parts.length;
      continue;
    }
    let keep = false;
    if (c.kind === "icc") keep = true;
    else if (c.kind === "exif") {
      orientation = exifOrientation(s.payload.subarray(6));
      keep = scope === "ai" && !c.ai;
    }
    if (keep) {
      parts.push(raw);
      kept.push(c);
      if (c.kind === "exif") exifKept = true;
    } else removed.push(c);
  }
  parts.push(b.subarray(parsed.scanStart, parsed.scanEnd));
  if (parsed.scanEnd < b.length) {
    const t = b.subarray(parsed.scanEnd);
    removed.push(
      block(
        "trailer",
        "Data after end of image",
        latin1(t, 0, Math.min(t.length, 1 << 20)),
        t.length,
      ),
    );
  }
  if (!exifKept && orientation !== 1) {
    // Keep the photo upright: re-write the orientation, and only that.
    const tiff = orientationTiff(orientation);
    const len = 2 + 6 + tiff.length;
    const seg = concat([
      Uint8Array.from([0xff, 0xe1, len >> 8, len & 0xff]),
      Uint8Array.from([0x45, 0x78, 0x69, 0x66, 0, 0]),
      tiff,
    ]);
    parts.splice(insertAt, 0, seg);
  }
  return { bytes: concat(parts), format: "jpeg", removed, kept };
}

// ---------------------------------------------------------------------------
// PNG
// ---------------------------------------------------------------------------

/** Chunks needed to reproduce the image exactly (critical, colour, animation). */
const PNG_IMAGE_CHUNKS: ReadonlySet<string> = new Set([
  "IHDR",
  "PLTE",
  "IDAT",
  "IEND",
  "tRNS",
  "cHRM",
  "gAMA",
  "iCCP",
  "sBIT",
  "sRGB",
  "cICP",
  "mDCv",
  "cLLi",
  "bKGD",
  "pHYs",
  "sPLT",
  "hIST",
  "acTL",
  "fcTL",
  "fdAT",
]);

interface PngChunk {
  type: string;
  start: number;
  end: number;
  data: Uint8Array;
}

function parsePng(b: Uint8Array): PngChunk[] | null {
  if (!startsWith(b, 0, "\x89PNG\r\n\x1a\n")) return null;
  const out: PngChunk[] = [];
  let o = 8;
  while (o + 12 <= b.length) {
    const len = u32be(b, o);
    const end = o + 12 + len;
    if (end > b.length) return null;
    const type = ascii(b, o + 4, 4);
    out.push({ type, start: o, end, data: b.subarray(o + 8, o + 8 + len) });
    o = end;
    if (type === "IEND") return out;
  }
  return null; // no IEND: truncated
}

function classifyPng(c: PngChunk): MetaBlock | null {
  const d = c.data;
  switch (c.type) {
    case "iCCP":
      return {
        kind: "icc",
        label: "ICC colour profile",
        size: d.length,
        ai: false,
        generators: [],
      };
    case "tEXt":
    case "zTXt":
    case "iTXt": {
      const nul = d.indexOf(0);
      const keyword = latin1(d, 0, nul < 0 ? Math.min(d.length, 79) : nul);
      if (keyword === "XML:com.adobe.xmp")
        return block("xmp", "XMP metadata", latin1(d), d.length);
      const b0 = block(
        "text",
        `Text chunk “${keyword}”`,
        latin1(d),
        d.length,
        AI_TEXT_KEYWORDS.has(keyword),
      );
      return b0;
    }
    case "eXIf":
      return block("exif", "EXIF", latin1(d), d.length);
    case "caBX":
      return block(
        "c2pa",
        "C2PA Content Credentials",
        latin1(d),
        d.length,
        true,
      );
    default:
      if (PNG_IMAGE_CHUNKS.has(c.type)) return null;
      return block("other", `Chunk “${c.type}”`, latin1(d), d.length);
  }
}

function inspectPng(b: Uint8Array): MetaBlock[] {
  const chunks = parsePng(b);
  if (!chunks) return [];
  return chunks.map(classifyPng).filter((x): x is MetaBlock => x !== null);
}

function stripPng(b: Uint8Array, scope: StripScope): StripResult | null {
  const chunks = parsePng(b);
  if (!chunks) return null;
  const parts: Uint8Array[] = [b.subarray(0, 8)];
  const removed: MetaBlock[] = [];
  const kept: MetaBlock[] = [];
  let orientation = 1;
  let exifKept = false;
  for (const c of chunks) {
    const m = classifyPng(c);
    if (!m) {
      parts.push(b.subarray(c.start, c.end));
      continue;
    }
    if (m.kind === "exif") orientation = payloadOrientation(c.data);
    const keep =
      m.kind === "icc" ||
      (scope === "ai" && m.kind === "exif" && !m.ai) ||
      (scope === "ai" && c.type === "tIME");
    if (keep) {
      parts.push(b.subarray(c.start, c.end));
      kept.push(m);
      if (m.kind === "exif") exifKept = true;
    } else removed.push(m);
  }
  if (!exifKept && orientation !== 1) {
    // Keep the photo upright: an eXIf chunk holding only the orientation,
    // straight after IHDR (parts[1]), since eXIf must precede the first IDAT.
    const td = concat([enc4("eXIf"), orientationTiff(orientation)]);
    parts.splice(2, 0, concat([be32(td.length - 4), td, be32(crc32(td))]));
  }
  return { bytes: concat(parts), format: "png", removed, kept };
}

// ---------------------------------------------------------------------------
// WebP
// ---------------------------------------------------------------------------

const WEBP_IMAGE_CHUNKS: ReadonlySet<string> = new Set([
  "VP8 ",
  "VP8L",
  "VP8X",
  "ALPH",
  "ANIM",
  "ANMF",
]);

interface RiffChunk {
  fourcc: string;
  start: number;
  end: number; // including the pad byte
  data: Uint8Array;
}

function parseWebp(b: Uint8Array): RiffChunk[] | null {
  if (!(startsWith(b, 0, "RIFF") && startsWith(b, 8, "WEBP"))) return null;
  const riffEnd = Math.min(b.length, 8 + u32le(b, 4));
  const out: RiffChunk[] = [];
  let o = 12;
  while (o + 8 <= riffEnd) {
    const size = u32le(b, o + 4);
    const dataEnd = o + 8 + size;
    if (dataEnd > riffEnd) return null;
    const end = Math.min(riffEnd, dataEnd + (size & 1));
    out.push({
      fourcc: ascii(b, o, 4),
      start: o,
      end,
      data: b.subarray(o + 8, dataEnd),
    });
    o = end;
  }
  return out;
}

function classifyWebp(c: RiffChunk): MetaBlock | null {
  const d = c.data;
  switch (c.fourcc) {
    case "ICCP":
      return {
        kind: "icc",
        label: "ICC colour profile",
        size: d.length,
        ai: false,
        generators: [],
      };
    case "EXIF":
      return block("exif", "EXIF", latin1(d), d.length);
    case "XMP ":
      return block("xmp", "XMP metadata", latin1(d), d.length);
    case "C2PA":
    case "JUMB":
      return block(
        "c2pa",
        "C2PA Content Credentials",
        latin1(d),
        d.length,
        true,
      );
    default:
      if (WEBP_IMAGE_CHUNKS.has(c.fourcc)) return null;
      return block("other", `Chunk “${c.fourcc.trim()}”`, latin1(d), d.length);
  }
}

function inspectWebp(b: Uint8Array): MetaBlock[] {
  const chunks = parseWebp(b);
  if (!chunks) return [];
  return chunks.map(classifyWebp).filter((x): x is MetaBlock => x !== null);
}

function stripWebp(b: Uint8Array, scope: StripScope): StripResult | null {
  const chunks = parseWebp(b);
  if (!chunks) return null;
  const parts: Uint8Array[] = [];
  const removed: MetaBlock[] = [];
  const kept: MetaBlock[] = [];
  let vp8x: Uint8Array | null = null;
  let hasExif = false;
  let hasXmp = false;
  let orientation = 1;
  for (const c of chunks) {
    const m = classifyWebp(c);
    if (m?.kind === "exif") orientation = payloadOrientation(c.data);
    const keep =
      !m || m.kind === "icc" || (scope === "ai" && m.kind === "exif" && !m.ai);
    if (!keep) {
      removed.push(m!);
      continue;
    }
    const raw = b.slice(c.start, c.end);
    if (c.fourcc === "VP8X") vp8x = raw;
    if (m) kept.push(m);
    if (c.fourcc === "EXIF") hasExif = true;
    if (c.fourcc === "XMP ") hasXmp = true;
    parts.push(raw);
  }
  if (vp8x && !hasExif && orientation !== 1) {
    // Keep the photo upright: an EXIF chunk holding only the orientation,
    // after the image data where the container spec puts it. (EXIF needs the
    // extended VP8X header, which any file that carried one already has.)
    const tiff = orientationTiff(orientation); // even length: no pad byte
    parts.push(concat([enc4("EXIF"), le32(tiff.length), tiff]));
    hasExif = true;
  }
  if (vp8x && vp8x.length > 8) {
    // VP8X flags byte: ..ILEXA. (ICC 0x20, alpha 0x10, EXIF 0x08, XMP 0x04, anim 0x02)
    let f = vp8x[8]! & ~0x0c;
    if (hasExif) f |= 0x08;
    if (hasXmp) f |= 0x04;
    vp8x[8] = f;
  }
  const body = concat(parts);
  const size = 4 + body.length;
  const header = Uint8Array.from([
    0x52,
    0x49,
    0x46,
    0x46,
    size & 0xff,
    (size >> 8) & 0xff,
    (size >> 16) & 0xff,
    (size >>> 24) & 0xff,
    0x57,
    0x45,
    0x42,
    0x50,
  ]);
  return { bytes: concat([header, body]), format: "webp", removed, kept };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Report every metadata block in a file and whether it carries an AI label. */
export function inspectLabels(bytes: Uint8Array): LabelReport {
  const format = detectLabelFormat(bytes);
  let blocks: MetaBlock[];
  if (format === "jpeg") blocks = inspectJpeg(bytes);
  else if (format === "png") blocks = inspectPng(bytes);
  else if (format === "webp") blocks = inspectWebp(bytes);
  else {
    // ISO-BMFF (AVIF/HEIC) and others: a coarse scan of the leading metadata
    // area, enough to report a label. These are cleaned by re-encoding.
    const head = latin1(bytes, 0, Math.min(bytes.length, 1 << 20));
    blocks = [];
    if (head.includes("jumb") || head.includes("c2pa"))
      blocks.push(block("c2pa", "C2PA Content Credentials", head, 0, true));
    if (head.includes("ns.adobe.com/xap"))
      blocks.push(block("xmp", "XMP metadata", head, 0));
    if (head.includes("Exif\0")) blocks.push(block("exif", "EXIF", head, 0));
  }
  const generators = [...new Set(blocks.flatMap((x) => x.generators))];
  return { format, blocks, generators, aiLabelled: blocks.some((x) => x.ai) };
}

/**
 * Remove AI labels without touching the image data. Returns null when the
 * container is not one this module can rewrite (AVIF, HEIC, GIF, ...) or is
 * malformed; the caller should then re-encode the decoded pixels instead.
 *
 * The output is re-inspected before it is returned: if anything carrying an AI
 * label survived, this throws rather than handing back a "clean" file that
 * isn't.
 */
export function stripLabels(
  bytes: Uint8Array,
  scope: StripScope = "ai",
): StripResult | null {
  const format = detectLabelFormat(bytes);
  const res =
    format === "jpeg"
      ? stripJpeg(bytes, scope)
      : format === "png"
        ? stripPng(bytes, scope)
        : format === "webp"
          ? stripWebp(bytes, scope)
          : null;
  if (!res) return null;
  const after = inspectLabels(res.bytes);
  const leftover = after.blocks.filter(
    (x) => x.ai || (scope === "all" && x.kind !== "icc" && x.kind !== "exif"),
  );
  if (leftover.length) {
    throw new Error(
      `Could not remove: ${leftover.map((x) => x.label).join(", ")}`,
    );
  }
  return res;
}

/** Short, de-duplicated summary of removed blocks for the UI. */
export function summarizeRemoved(blocks: MetaBlock[]): string[] {
  const order: BlockKind[] = [
    "c2pa",
    "xmp",
    "iptc",
    "exif",
    "text",
    "comment",
    "trailer",
    "other",
  ];
  const names: Record<BlockKind, string> = {
    c2pa: "C2PA",
    xmp: "XMP",
    iptc: "IPTC",
    exif: "EXIF",
    text: "generation data",
    comment: "comment",
    trailer: "trailing data",
    other: "other metadata",
    icc: "ICC",
  };
  const kinds = new Set(blocks.map((b) => b.kind));
  return order.filter((k) => kinds.has(k)).map((k) => names[k]);
}
