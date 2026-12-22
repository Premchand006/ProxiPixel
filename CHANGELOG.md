# Changelog

All notable changes to ProxiPixel are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.0.0] - 2026-12-22

First stable release. Every tool runs in the browser; the backend stores metadata only.

### Tools

- **Convert** between PNG, JPG (with a `.jpeg` extension option), WebP, AVIF, BMP, GIF,
  TIFF, ICO, SVG and PDF, with HEIC as an input. PDF pages convert to images and back.
- **Upscale** up to 4K UHD with gamma-correct Lanczos resampling, linear-light denoise,
  noise-gated clarity and thresholded sharpening.
- **Optimize** to a target quality, or to a target file size found by binary search.
- **Watermark** removal for Gemini's visible logo by reversing the alpha blend, with no
  generative fill.
- **AI label** removal: strips the C2PA, IPTC, XMP and EXIF metadata behind "Made with
  AI" labels without re-encoding JPG, PNG or WebP.
- **Video** transcoding to MP4, WebM and GIF with trim, aspect-ratio crop, frame rate and
  mute, using FFmpeg.wasm.
- **Documents**: two-way conversion of DOCX, ODT, RTF, PDF, Markdown, HTML, TXT, XLSX, CSV
  and ODS, with PPTX as an input.
- **PDF tools**: merge, split, remove, extract, reorder, rotate, crop margins and add page
  numbers.

### Workspace

- Batch queue with per-file progress and ZIP export.
- Before/after compare slider for images and inline video preview.
- EXIF report on every result. Orientation is kept for PNG and WebP, and the result says
  when the PNG fallback drops EXIF.
- System, light and dark themes, with full keyboard support.

### Accounts (optional)

- Sign in with a magic link or Google through Supabase Auth.
- Job history, named presets, a private library of saved outputs and expiring share
  links.
- Zod validation, per-user rate limiting and row-level security on every server action.

### Discoverability

- A landing page for every tool and a format page for each popular conversion, including
  every WebP and AVIF pair.
- Sitemap, robots rules, `llms.txt`, a web app manifest, icons, Open Graph cards and
  JSON-LD structured data. Account and share pages are kept out of search indexes.

### Operations

- CI runs typecheck, lint, 267 unit tests, the production build, a production dependency
  audit, a Lighthouse budget, 47 Playwright tests and a secret scan.
- A weekly workflow audits every dependency, including development tooling.
- Sentry error tracking and Netlify deployment with a strict Content-Security-Policy.

[Unreleased]: https://github.com/Premchand006/ProxiPixel/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/Premchand006/ProxiPixel/releases/tag/v1.0.0
