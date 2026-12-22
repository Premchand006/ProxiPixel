<div align="center">

<img src="public/logo.png" alt="ProxiPixel" width="96" height="96" />

# ProxiPixel

**A private media studio that runs entirely in your browser.**

Convert, upscale and compress images, transcode video, convert documents and edit PDFs,
all without your files ever leaving your device.

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=000)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38BDF8?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Auth_·_Postgres_·_Storage-3FCF8E?logo=supabase&logoColor=white)](https://supabase.com/)
[![Tests](https://img.shields.io/badge/tests-267_unit_·_47_e2e-success)](#quality)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](./LICENSE)

[Features](#features) · [Architecture](#architecture) · [SEO](#seo--discoverability) · [Getting started](#getting-started) · [Deployment](#deployment) · [Security](#security--privacy) · [Contributing](#contributing)

</div>

---

## Why ProxiPixel

Most online converters upload your files to someone else's server. ProxiPixel does the
work on your own device instead, using the Canvas API, WebAssembly and purpose-built
TypeScript engines.

|                            |                                                                                                           |
| :------------------------- | :-------------------------------------------------------------------------------------------------------- |
| **Private by design**      | Media is decoded, processed and encoded locally. Servers never receive it.                                |
| **Zero processing cost**   | There is no transcoding backend to scale, because each visitor's browser does its own work.               |
| **No install, no sign-up** | Every tool works signed out. An account only adds history, presets and a saved library.                   |
| **Supply-chain safe**      | Every runtime library is pinned, vendored and served from the app's own origin. Nothing loads from a CDN. |

## Features

Eight tools in one workspace, each with its own landing page:

| Tool                                        | Capability                                                                                                                       | Formats                                                                     |
| :------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------- |
| **Convert** (`/`)                           | Re-encode between image formats, including PDF ⇄ image                                                                           | PNG · JPG · WebP · AVIF · BMP · GIF · TIFF · ICO · SVG · PDF · HEIC (input) |
| **Upscale** (`/image-upscaler`)             | Enlarge up to 4K UHD with gamma-correct Lanczos resampling, linear-light denoise, noise-gated clarity and thresholded sharpening | Any image, up to 3840 px on the long edge                                   |
| **Optimize** (`/image-compressor`)          | Compress to a target quality, or to a target file size found by binary search                                                    | AVIF · WebP · JPG, with an optional width cap                               |
| **Watermark** (`/gemini-watermark-remover`) | Remove Gemini's visible logo by solving the alpha-blend equation, with no generative fill                                        | PNG · JPG · WebP                                                            |
| **AI label** (`/ai-label-remover`)          | Strip the C2PA, IPTC and XMP metadata behind "Made with AI" labels, without re-encoding                                          | JPG · PNG · WebP lossless; AVIF · HEIC · GIF · TIFF · BMP saved as PNG      |
| **Video** (`/video-converter`)              | Transcode, trim, crop to an aspect ratio, change frame rate and mute, using FFmpeg.wasm                                          | MP4 (H.264) · WebM (VP9) · GIF                                              |
| **Documents** (`/document-converter`)       | Two-way conversion of documents and spreadsheets, bridged through tables                                                         | DOCX · ODT · RTF · PDF · MD · HTML · TXT · XLSX · CSV · ODS · PPTX (input)  |
| **PDF tools** (`/pdf-tools`)                | Merge, split, remove, extract, reorder, rotate, crop margins and add page numbers                                                | PDF                                                                         |

**Every tool also includes:**

- **Batch queue** with per-file progress and one-click ZIP export
- **Before/after compare slider** for images and inline preview for video
- **Metadata stripping**: re-encoding removes EXIF data, and each result shows what was removed (GPS, camera, timestamps)
- **Accounts** (optional): job history, named presets, a private library of saved outputs and expiring share links
- **Accessibility**: full keyboard support for tabs, drop zones and sliders, plus System, Light and Dark themes

## Architecture

The browser does all of the media work. The backend is small, stateless and stores
metadata only.

```mermaid
flowchart TB
    subgraph Client["Browser: all media processing"]
        direction TB
        UI["Next.js + React UI<br/>tabs · drop zone · queue"]
        ENG["Media engines<br/>Canvas · FFmpeg.wasm · pdf-lib · SheetJS"]
        UI --> ENG --> OUT["Download · ZIP"]
    end

    subgraph Platform["Backend: metadata only"]
        direction TB
        SA["Server Actions<br/>Zod-validated · rate-limited"]
        DB[("Postgres<br/>profiles · jobs · presets · shares")]
        ST[("Object Storage<br/>opt-in saved outputs")]
        SA --> DB
        SA --> ST
    end

    UI -. "metadata + explicit saves<br/>(never raw media)" .-> SA
    AUTH["Supabase Auth<br/>magic link · OAuth"] --- UI
```

### Design principles

1. **The engine is framework-independent.** Engine functions work on `RawImage`, a
   DOM-free RGBA buffer, so they run and are unit tested in plain Node.
2. **Heavy code loads on demand.** FFmpeg, pdf.js, the watermark engine and the document
   libraries load with dynamic `import()` the first time you use them, which keeps the
   first page load small.
3. **Media never reaches the server.** Only job metadata is recorded. Uploading an output
   is always something you do deliberately, one file at a time.
4. **The edge is hardened.** A strict Content-Security-Policy, Row Level Security and
   validation on every action are on by default.

### Image pipeline

All of the image tools share a single decode → transform → encode pipeline.

```mermaid
flowchart LR
    A["Drop · click · paste"] --> B{File type}
    B -->|image| C["Decode → Canvas"]
    B -->|PDF| D["pdf.js → page canvases"]
    B -->|HEIC / TIFF / SVG / ICO| E["heic-to · UTIF · SVG raster · ICO parser"]
    C & D & E --> F["RawImage<br/>RGBA, DOM-free"]
    F --> G["Engine<br/>convert · upscale · optimize · watermark"]
    G --> H["Encode<br/>PNG · JPG · WebP · AVIF · BMP · GIF · TIFF · ICO · SVG · PDF"]
    H --> I["Download · ZIP · Save to library"]
```

### Upscaling

Upscale is a four-stage pipeline that works in linear light, so averaging and blending
behave like physical light rather than gamma-encoded values:

1. **Denoise.** A radius-1 blend in linear light reduces sensor noise before it gets
   magnified.
2. **Lanczos (a = 3).** A separable resampler with weights normalized for each output
   sample, so flat colors stay exactly flat.
3. **Clarity.** A wide Gaussian unsharp mask boosts local contrast. A noise gate skips
   flat regions so JPEG blocking isn't amplified.
4. **Sharpen.** A thresholded Gaussian unsharp mask sharpens edges without halos.

### Watermark removal

Gemini applies its logo with standard alpha compositing. If you know the logo and its
alpha map, you can solve the blend equation exactly for the original pixels:

$$\text{original} = \frac{\text{watermarked} - \alpha \cdot \text{logo}}{1 - \alpha}$$

```mermaid
flowchart LR
    A["Gemini image"] --> B["Locate mark<br/>size catalog + anchor search"]
    B --> C["Reverse alpha blend<br/>calibrated α maps"]
    C --> D{"Residue on a<br/>uniform background?"}
    D -->|yes| E["Local re-fit<br/>size · offset · gain"]
    D -->|no| F["Clean image"]
    E --> F
```

At native Gemini output sizes the removal is lossless. If an image has been resized, a
local re-fit cleans up any faint ghost that remains on a uniform background.

### AI label removal

Platforms decide to show a "Made with AI" label mostly by reading what the file says
about itself. Generators and editors record that in several places:

| Signal                                             | Where it lives                                                 |
| :------------------------------------------------- | :------------------------------------------------------------- |
| C2PA Content Credentials                           | JUMBF boxes: JPEG APP11, PNG `caBX`, WebP `C2PA`               |
| IPTC `DigitalSourceType = trainedAlgorithmicMedia` | XMP packet, and the IPTC block in the Photoshop APP13 resource |
| Generator name (Midjourney, Firefly, DALL·E, …)    | EXIF Software / ImageDescription / UserComment                 |
| Prompt and sampler settings                        | PNG text chunks (`parameters`, ComfyUI `prompt`/`workflow`, …) |

[`lib/engine/ailabel.ts`](lib/engine/ailabel.ts) rewrites the container instead of
re-encoding it. JPEG segments, PNG chunks and WebP chunks are copied only when a decoder
needs them to show the same pixels (frame headers, tables, image data, ICC profile), so
the compressed image data comes through byte for byte. **AI labels** mode keeps camera
EXIF that names no generator; **All metadata** drops it too but re-writes the EXIF
orientation alone, so photos don't turn sideways. The output is inspected again before
it's returned, and the job fails rather than handing back a file that still carries a
label. Containers it can't rewrite (AVIF, HEIC, GIF, TIFF, BMP, PDF pages) are re-encoded
from the decoded pixels as PNG, and the result card says so.

### Document conversion

Documents convert through an intermediate model of HTML blocks, and spreadsheets through a
SheetJS workbook. A table bridge connects the two, so conversions such as `XLSX → Markdown`
or `HTML table → CSV` work directly.

```mermaid
flowchart LR
    subgraph Docs["Documents"]
        direction LR
        TXT; MD; HTML; RTF; DOCX; ODT; PDF; PPTX["PPTX (in)"]
    end
    subgraph Sheets["Spreadsheets"]
        direction LR
        CSV; XLSX; ODS
    end
    Docs <--> H1(("HTML<br/>blocks"))
    Sheets <--> H2(("Workbook"))
    H1 <-->|table bridge| H2
```

## SEO & discoverability

Every tool is a single-page workspace, but each one also has a crawlable,
statically generated landing page. All of it is driven by one data module,
[`lib/seo/site.ts`](lib/seo/site.ts), so titles, descriptions, the sitemap,
structured data, `llms.txt` and the on-page guides can't drift apart.

| Piece              | Where                                                                      | What it does                                                                                                         |
| :----------------- | :------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------- |
| Tool landing pages | `app/[tool]/page.tsx`                                                      | `/image-upscaler`, `/pdf-tools`, …: open the studio on that tool with its own H1, intro and guide                    |
| Format pages       | `app/convert/[pair]/page.tsx`                                              | 55 curated pairs such as `/convert/heic-to-jpg`, with the output format preselected and pair-specific notes          |
| Tab ⇄ URL sync     | `components/Studio.tsx`                                                    | Switching tabs updates the URL and `<title>` (via `history.replaceState`), keeping queued files                      |
| Metadata           | `lib/seo/metadata.ts`                                                      | Canonical URL, Open Graph, Twitter card and keywords per page; `noindex` for account and share pages                 |
| Structured data    | `lib/seo/jsonld.ts`                                                        | `WebSite` + `Organization` site-wide, a free `WebApplication` per tool, `BreadcrumbList` on sub-pages                |
| Social cards       | `app/**/opengraph-image.tsx`                                               | 1200×630 Open Graph images generated at build time for every page                                                    |
| Crawler files      | `app/sitemap.ts`, `app/robots.ts`, `app/llms.txt/route.ts`                 | Sitemap of every landing page, permissive robots rules, and an [llms.txt](https://llmstxt.org) map for AI assistants |
| Icons & PWA        | `app/favicon.ico`, `app/icon.png`, `app/apple-icon.png`, `app/manifest.ts` | Lightweight icons derived from the logo by `tools/generate-icons.mjs`, plus a web app manifest                       |
| Footer links       | `components/SiteFooter.tsx`                                                | Plain `<a href>` links to every landing page, since the tool tabs are buttons                                        |

Private routes (`/library`, `/presets`, `/login`, `/s/*`) carry both a `noindex`
robots meta tag and an `X-Robots-Tag` header. The format pages are deliberately
a short, hand-written list rather than a generated format × format matrix, and
`tests/seo/site.test.ts` enforces title and description lengths, uniqueness,
sitemap coverage and the absence of deprecated FAQ/HowTo markup. Lighthouse CI
fails the build if the SEO score drops below 95.

## Tech stack

| Layer           | Technology                                                                                       |
| :-------------- | :----------------------------------------------------------------------------------------------- |
| Framework       | Next.js 16 (App Router, Server Actions, React Server Components), React 19                       |
| Language        | TypeScript (strict)                                                                              |
| Styling         | Tailwind CSS 4, CSS custom properties, `light-dark()` theming                                    |
| Image engine    | Canvas API; Lanczos, Gaussian unsharp mask, BMP encoder and size optimizer written in TypeScript |
| Video           | FFmpeg.wasm (loaded on demand)                                                                   |
| Documents & PDF | SheetJS, mammoth, docx, marked, turndown, jszip, pdf-lib, pdf.js, jsPDF                          |
| Backend         | Supabase (Postgres, Auth, Storage), Drizzle ORM, Zod                                             |
| Platform        | Upstash Redis rate limiting, Sentry error tracking (both optional)                               |
| Tooling         | pnpm, ESLint 10, Prettier, Vitest, Playwright, Lighthouse CI                                     |

## Project structure

```text
.
├── app/                 Next.js App Router: studio, login, library, presets, public shares
├── components/          React UI: studio shell, tool panels, queue, compare, auth
├── lib/
│   ├── engine/          Framework-independent media engine (image, video, PDF, watermark, AI labels)
│   ├── docs/            Document and spreadsheet conversion hub
│   ├── app/             Client state, processing dispatch, downloads, theming
│   ├── seo/             Landing-page copy, metadata, JSON-LD and social-card builders
│   └── supabase/        Browser, server and admin clients
├── server/              Server Actions: jobs, presets, outputs, shares, validation, rate limits
├── db/                  Drizzle schema, SQL migrations, RLS and storage policies
├── tests/               Vitest unit and integration tests
├── e2e/                 Playwright suites and generated sample fixtures
└── tools/               Build-time asset vendoring and icon generation
```

## Getting started

### Prerequisites

- **Node.js** 22.12 or newer
- **pnpm** 10 (`corepack enable` picks up the pinned version)
- **Supabase** project (optional). You only need it for accounts, history and the
  library. Every tool works without it.

### Install and run

```bash
git clone https://github.com/Premchand006/ProxiPixel.git
cd ProxiPixel
pnpm install
cp .env.example .env.local
pnpm dev                     # → http://localhost:3000
```

`pnpm install` runs a postinstall step that copies the pinned runtime libraries
(FFmpeg.wasm, pdf.js and others) into `public/vendor/`.

### Configuration

| Variable                                                                      |   Required   | Purpose                                                                                                                                                                                      |
| :---------------------------------------------------------------------------- | :----------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`                                                    | for accounts | Supabase project URL                                                                                                                                                                         |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`                                               | for accounts | Public anon key                                                                                                                                                                              |
| `SUPABASE_SERVICE_ROLE_KEY`                                                   | for accounts | Server-only key. Never expose it to the client.                                                                                                                                              |
| `DATABASE_URL` / `DIRECT_URL`                                                 | for accounts | Pooled runtime connection / direct connection for migrations                                                                                                                                 |
| `NEXT_PUBLIC_SITE_URL`                                                        |     yes      | Public base URL, used for auth redirects, canonical URLs, the sitemap and social cards. For SEO URLs it falls back to Netlify's `URL` or Vercel's `VERCEL_PROJECT_PRODUCTION_URL` when unset |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` / `NEXT_PUBLIC_BING_SITE_VERIFICATION` |      no      | Search Console and Bing Webmaster Tools verification tokens                                                                                                                                  |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN`                                           |      no      | Distributed rate limiting. Falls back to an in-memory limiter.                                                                                                                               |
| `NEXT_PUBLIC_SENTRY_DSN`                                                      |      no      | Error tracking. Add `SENTRY_ORG`, `SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN` for source maps.                                                                                                  |

### Database setup (optional)

```bash
pnpm drizzle:migrate
```

Then run `db/policies.sql`, `db/auth-setup.sql` and `db/storage-setup.sql` in the Supabase
SQL editor to enable Row Level Security, auth triggers and the private storage bucket.

## Deployment

ProxiPixel deploys as a standard Next.js app.

- **Vercel**: import the repository, set the environment variables, and deploy. No extra
  config is needed.
- **Netlify**: `netlify.toml` is included and uses the official Next.js runtime. The
  request proxy runs as an Edge Function.

Set `NEXT_PUBLIC_SITE_URL` to the production URL, and add it to the Supabase Auth
redirect allow-list. It is baked into canonical URLs, the sitemap and Open Graph
images at build time, so redeploy after changing it. Then submit
`<your-domain>/sitemap.xml` in Google Search Console and Bing Webmaster Tools.

## Quality

| Command         | What it runs                                                                                              |
| :-------------- | :-------------------------------------------------------------------------------------------------------- |
| `pnpm test`     | 267 Vitest unit tests covering the engines, server actions, document conversions and SEO invariants       |
| `pnpm test:e2e` | 47 Playwright tests in real Chromium against real sample files, covering every tool and the landing pages |
| `pnpm verify`   | Typecheck → lint → unit tests → production build                                                          |

Every push and pull request goes through these continuous integration gates:

- typecheck, lint, unit tests and a production build
- a production-dependency audit (high or critical findings fail the build)
- Lighthouse CI with a Core Web Vitals budget and a minimum SEO score
- the full Playwright end-to-end suite

The end-to-end suite checks output bytes and MIME types for every image input → output
pair, every document conversion, the FFmpeg video pipeline and the PDF tools. Headless
Chromium has no AVIF encoder, so AVIF output and heavy VP9 encoding are covered by unit
tests of the encoders and argument builders instead.

## Security & privacy

- **On-device processing.** No server and no third party ever receives your media.
- **Same-origin runtime.** Every media library is a pinned npm dependency that is vendored
  at build time. Nothing is fetched from a CDN.
- **Metadata-only storage.** The database records job details (tool, format, size,
  options, timestamp), never file contents.
- **Explicit uploads only.** A file reaches your private storage bucket only when you
  click **Save**.
- **Row Level Security.** Each user can read and write only their own rows. Share links
  are signed and expire.
- **Hardened server.** Every Server Action validates its input with Zod, gets the user's
  identity from the session and is rate-limited.
- **Strict headers.** The app sets a Content-Security-Policy, `X-Frame-Options: DENY`, a
  locked-down `Permissions-Policy` and a strict referrer policy.

## Known limitations

- **Upscale** uses classical resampling. It enhances the detail already in the image, but
  it can't invent new detail the way a trained super-resolution model does.
- **Watermark** removes only Gemini's visible corner logo. It does not affect invisible
  watermarks such as SynthID.
- **AI label** removes metadata only. It can't remove signals embedded in the pixels,
  such as Google's SynthID, and a platform may still classify an image as AI by looking
  at it.
- **Documents** can import `.pptx` but not export it, and legacy `.ppt` is not supported.
  Full Office fidelity would need server-side LibreOffice, which goes against the
  no-upload design.
- **PDF tools** work on whole pages. They don't edit or reflow the text inside a page.

## Contributing

Contributions are welcome. Before you open a pull request:

1. Create a feature branch from `main`.
2. Run `pnpm verify` and make sure typecheck, lint, tests and the build all pass.
3. Add or update tests for any engine or server change.
4. Keep pull requests focused, and write a clear description of the change.

[CONTRIBUTING.md](./CONTRIBUTING.md) has the full guide. Report vulnerabilities privately
as described in [SECURITY.md](./SECURITY.md), and see [CHANGELOG.md](./CHANGELOG.md) for
what changed in each release.

## Acknowledgments

- The watermark engine (`lib/engine/watermark/vendor/`) is a vendored build of
  [gemini-watermark-remover](https://github.com/GargantuaX/gemini-watermark-remover) by
  GargantuaX, a JavaScript port of
  [Gemini Watermark Tool](https://github.com/allenk/GeminiWatermarkTool) by Allen Kuo.
  Both are MIT licensed. The reverse-alpha method and calibrated masks are © their
  authors.
- Built on [Next.js](https://nextjs.org/), [Supabase](https://supabase.com/),
  [FFmpeg.wasm](https://ffmpegwasm.netlify.app/), [SheetJS](https://sheetjs.com/),
  [pdf-lib](https://pdf-lib.js.org/), [mammoth.js](https://github.com/mwilliamson/mammoth.js),
  [docx](https://docx.js.org/) and [heic-to](https://github.com/hoppergee/heic-to).

## License

Released under the [MIT License](./LICENSE). Vendored components keep their original
licenses and attribution.
