import { describe, expect, it } from "vitest";
import {
  SVG_MAX_LONG_EDGE,
  SVG_MIN_LONG_EDGE,
  svgLengthPx,
  svgRenderSize,
  svgViewBoxSize,
  svgWrappingPng,
} from "@/lib/engine/svg";

describe("svgLengthPx", () => {
  it("converts absolute units to CSS px", () => {
    expect(svgLengthPx("120")).toBe(120);
    expect(svgLengthPx("120px")).toBe(120);
    expect(svgLengthPx("1in")).toBe(96);
    expect(svgLengthPx("72pt")).toBe(96);
    expect(svgLengthPx("25.4mm")).toBeCloseTo(96);
    expect(svgLengthPx(" 2.54cm ")).toBeCloseTo(96);
  });

  it("returns null for relative, missing or invalid lengths", () => {
    expect(svgLengthPx("100%")).toBeNull();
    expect(svgLengthPx("auto")).toBeNull();
    expect(svgLengthPx("")).toBeNull();
    expect(svgLengthPx(null)).toBeNull();
    expect(svgLengthPx("0")).toBeNull();
    expect(svgLengthPx("-5")).toBeNull();
  });
});

describe("svgViewBoxSize", () => {
  it("reads space- or comma-separated viewBoxes", () => {
    expect(svgViewBoxSize("0 0 24 12")).toEqual({ width: 24, height: 12 });
    expect(svgViewBoxSize("-5,-5,10,20")).toEqual({ width: 10, height: 20 });
  });

  it("rejects malformed or empty viewBoxes", () => {
    expect(svgViewBoxSize("0 0 24")).toBeNull();
    expect(svgViewBoxSize("0 0 0 10")).toBeNull();
    expect(svgViewBoxSize("a b c d")).toBeNull();
  });
});

describe("svgRenderSize", () => {
  it("scales a small icon up to the minimum long edge", () => {
    expect(svgRenderSize({ width: "24", height: "12" })).toEqual({
      width: SVG_MIN_LONG_EDGE,
      height: SVG_MIN_LONG_EDGE / 2,
    });
  });

  it("keeps a size already in range", () => {
    expect(svgRenderSize({ width: "1600", height: "900" })).toEqual({
      width: 1600,
      height: 900,
    });
  });

  it("caps very large declared sizes", () => {
    const s = svgRenderSize({ width: "20000", height: "10000" });
    expect(s).toEqual({
      width: SVG_MAX_LONG_EDGE,
      height: SVG_MAX_LONG_EDGE / 2,
    });
  });

  it("uses the viewBox when width/height are missing or relative", () => {
    expect(svgRenderSize({ viewBox: "0 0 2000 1000" })).toEqual({
      width: 2000,
      height: 1000,
    });
    expect(
      svgRenderSize({ width: "100%", height: "100%", viewBox: "0 0 2000 500" }),
    ).toEqual({ width: 2000, height: 500 });
  });

  it("derives a missing side from the viewBox aspect ratio", () => {
    expect(svgRenderSize({ width: "2048", viewBox: "0 0 4 1" })).toEqual({
      width: 2048,
      height: 512,
    });
  });

  it("falls back to a square when nothing usable is declared", () => {
    expect(svgRenderSize({})).toEqual({ width: 1024, height: 1024 });
  });
});

describe("svgWrappingPng", () => {
  it("embeds the PNG at its native size", () => {
    const svg = svgWrappingPng("data:image/png;base64,AAAA", 40, 30);
    expect(svg).toContain('width="40" height="30" viewBox="0 0 40 30"');
    expect(svg).toContain('xlink:href="data:image/png;base64,AAAA"');
    // The data URL appears once, so the file isn't double-sized.
    expect(svg.split("base64,AAAA").length).toBe(2);
  });
});
