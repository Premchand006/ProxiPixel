"use client";

import { useStudio } from "@/lib/app/store";
import { OUT_CONVERT } from "@/lib/engine/encode";
import type { ImageFormat } from "@/lib/engine/types";
import type { JpegExt } from "@/lib/app/types";
import { RunButton } from "@/components/RunButton";

const WARN: Partial<Record<ImageFormat, string>> = {
  gif: "GIF is limited to 256 colours, so it suits graphics better than photos.",
  tiff: "TIFF here is uncompressed (large files, lossless).",
  pdf: "Each image becomes a one-page PDF sized to fit.",
  bmp: "BMP is uncompressed 24-bit.",
  ico: "ICO holds icon sizes from 16 up to 256 px (no larger than the image). Non-square images are centred on a transparent square.",
  svg: "The SVG embeds the image as pixels; it isn’t traced into vector shapes.",
};

// Pixel re-encodes images to pixel formats, plus PDF as a one-page wrap
// around the image (lib/engine/pdf.ts), grouped separately since it isn't
// a pixel format. Document round-tripping (DOCX/MD/HTML/XLSX, PDF included)
// lives in the Documents tab.
const DOCUMENT_FORMATS: ReadonlySet<ImageFormat> = new Set(["pdf"]);
const IMAGE_GROUP = OUT_CONVERT.filter(([v]) => !DOCUMENT_FORMATS.has(v));
const DOCUMENT_GROUP = OUT_CONVERT.filter(([v]) => DOCUMENT_FORMATS.has(v));

export function ConvertPanel() {
  const { options, setConvert, avifOK } = useStudio();
  const { fmt, q, jpegExt } = options.convert;
  const lossy = fmt === "jpeg" || fmt === "webp" || fmt === "avif";
  const hint =
    fmt === "avif"
      ? avifOK
        ? "AVIF: best compression, modern browsers."
        : "Your browser can’t encode AVIF. Try Chrome or Edge."
      : (WARN[fmt] ?? "");

  return (
    <>
      <div className="field">
        <label htmlFor="cFmt">Convert to</label>
        <select
          id="cFmt"
          value={fmt}
          onChange={(e) => setConvert({ fmt: e.target.value as ImageFormat })}
        >
          <optgroup label="Image formats">
            {IMAGE_GROUP.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </optgroup>
          <optgroup label="Document">
            {DOCUMENT_GROUP.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </optgroup>
        </select>
      </div>
      {fmt === "jpeg" && (
        <div className="field">
          <label htmlFor="cExt">File extension</label>
          <select
            id="cExt"
            value={jpegExt}
            onChange={(e) => setConvert({ jpegExt: e.target.value as JpegExt })}
          >
            <option value="jpg">.jpg</option>
            <option value="jpeg">.jpeg</option>
          </select>
        </div>
      )}
      {lossy && (
        <div className="field" id="cQwrap">
          <label htmlFor="cQ">Quality</label>
          <div className="rangewrap">
            <input
              type="range"
              id="cQ"
              min={40}
              max={100}
              value={q}
              onChange={(e) => setConvert({ q: +e.target.value })}
            />
            <span className="rangeval" id="cQv">
              {q}%
            </span>
          </div>
        </div>
      )}
      <div className="spacer" />
      <RunButton />
      <div className="hint" id="cHint">
        {hint}
      </div>
    </>
  );
}
