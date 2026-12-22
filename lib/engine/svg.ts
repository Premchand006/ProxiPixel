/**
 * SVG helpers. Pure: size maths and string building only, so they are
 * unit-testable in Node. Parsing and rasterising happen in decode.ts.
 *
 * Input: an SVG is drawn into a canvas at a size taken from its width/height
 * (or viewBox), scaled up so small icons don't come out tiny.
 *
 * Output: Pixel doesn't trace pixels into vector shapes. An SVG output is the
 * image embedded as a PNG inside an <svg> of the same size, which any SVG
 * consumer (browsers, Figma, Illustrator, Inkscape) can place and scale.
 */

/** Long edge an SVG is rendered at when it is smaller than this. */
export const SVG_MIN_LONG_EDGE = 1024;
/** Long-edge cap, so a huge declared size can't exhaust canvas memory. */
export const SVG_MAX_LONG_EDGE = 8192;
/** Size used when an SVG declares no usable width, height or viewBox. */
const SVG_FALLBACK = { width: 1024, height: 1024 };

const UNIT_PX: Record<string, number> = {
  "": 1,
  px: 1,
  pt: 96 / 72,
  pc: 16,
  in: 96,
  cm: 96 / 2.54,
  mm: 96 / 25.4,
  em: 16,
  rem: 16,
};

/** An SVG length attribute in CSS px, or null for %, auto or garbage. */
export function svgLengthPx(value: string | null | undefined): number | null {
  if (!value) return null;
  const m = /^\s*([+]?\d*\.?\d+(?:e[+-]?\d+)?)\s*([a-z]*)\s*$/i.exec(value);
  if (!m) return null;
  const factor = UNIT_PX[m[2]!.toLowerCase()];
  const n = parseFloat(m[1]!) * (factor ?? NaN);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** The width and height from a viewBox, or null if it isn't usable. */
export function svgViewBoxSize(
  viewBox: string | null | undefined,
): { width: number; height: number } | null {
  if (!viewBox) return null;
  const parts = viewBox
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return null;
  const [, , width, height] = parts as [number, number, number, number];
  return width > 0 && height > 0 ? { width, height } : null;
}

/**
 * The pixel size to rasterise an SVG at, from its root width, height and
 * viewBox. A missing side follows the viewBox aspect ratio. The result is
 * scaled so its long edge is between {@link SVG_MIN_LONG_EDGE} and
 * {@link SVG_MAX_LONG_EDGE}.
 */
export function svgRenderSize(attrs: {
  width?: string | null;
  height?: string | null;
  viewBox?: string | null;
}): { width: number; height: number } {
  const vb = svgViewBoxSize(attrs.viewBox);
  let w = svgLengthPx(attrs.width);
  let h = svgLengthPx(attrs.height);
  if (w && !h) h = vb ? (w * vb.height) / vb.width : w;
  else if (h && !w) w = vb ? (h * vb.width) / vb.height : h;
  else if (!w || !h) {
    w = vb?.width ?? SVG_FALLBACK.width;
    h = vb?.height ?? SVG_FALLBACK.height;
  }
  const long = Math.max(w, h);
  const scale =
    long < SVG_MIN_LONG_EDGE
      ? SVG_MIN_LONG_EDGE / long
      : long > SVG_MAX_LONG_EDGE
        ? SVG_MAX_LONG_EDGE / long
        : 1;
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  };
}

/** An SVG document that shows a PNG data URL at its native size. */
export function svgWrappingPng(
  pngDataUrl: string,
  width: number,
  height: number,
): string {
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ` +
    `width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    // xlink:href rather than SVG 2's plain href: older editors and renderers
    // (Illustrator, librsvg) only read the xlink form; browsers read both.
    `<image width="${width}" height="${height}" xlink:href="${pngDataUrl}"/>` +
    `</svg>\n`
  );
}
