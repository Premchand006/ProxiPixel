/**
 * Single source of truth for everything search engines, social cards and AI
 * crawlers see: site identity, per-tool landing pages and the curated set of
 * format-conversion pages. Page metadata, the sitemap, JSON-LD, llms.txt and
 * the on-page guides all read from here, so they can never drift apart.
 *
 * Plain data only (no React, no Node APIs): it's imported by Server
 * Components, metadata routes and client components alike.
 */
import type { JpegExt, Mode } from "@/lib/app/types";
import type { ImageFormat } from "@/lib/engine/types";

export const SITE_NAME = "ProxiPixel";

export const SITE_TAGLINE = "Private media tools that run in your browser";

export const SITE_DESCRIPTION =
  "Convert, upscale and compress images, transcode video, convert documents and edit PDFs in your browser. Free, no sign-up, and files never leave your device.";

export const REPO_URL = "https://github.com/Premchand006/ProxiPixel";

/** Theme colours, mirrored from the --ink token in app/globals.css. */
export const THEME_COLOR = { light: "#f5f6fa", dark: "#0f1117" } as const;

/**
 * Absolute origin of the deployment, without a trailing slash. Canonical URLs,
 * the sitemap, robots.txt, JSON-LD and social cards are all built from it, so
 * a wrong value silently points search engines elsewhere. In order:
 *
 * 1. NEXT_PUBLIC_SITE_URL, when set explicitly
 * 2. Netlify's URL (the site's primary URL, also on deploy previews, so
 *    previews canonicalize to production)
 * 3. Vercel's VERCEL_PROJECT_PRODUCTION_URL (a bare host)
 * 4. localhost, for local builds
 */
export function siteUrl(
  env: Record<string, string | undefined> = process.env,
): string {
  const vercel = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  const raw =
    env.NEXT_PUBLIC_SITE_URL?.trim() ||
    env.URL?.trim() ||
    (vercel ? `https://${vercel.replace(/^https?:\/\//, "")}` : "") ||
    "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

export function absoluteUrl(path: string): string {
  return `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

export interface QA {
  q: string;
  a: string;
}

export interface ToolPage {
  mode: Mode;
  /** Route path. The Convert tool lives on the home page. */
  path: string;
  /** Short name used in navigation, breadcrumbs and the footer. */
  name: string;
  /** <title> text, before the " | ProxiPixel" template suffix. */
  title: string;
  /** Meta description, 120–160 characters. */
  description: string;
  /** Visible page heading. */
  h1: string;
  /** One-sentence summary shown under the heading. */
  lead: string;
  keywords: string[];
  steps: string[];
  features: string[];
  formats: string;
  questions: QA[];
}

const PRIVACY_QA: QA = {
  q: "Are my files uploaded anywhere?",
  a: "No. Files are decoded, processed and encoded by your own browser using the Canvas API and WebAssembly. Nothing is sent to a server unless you are signed in and click Save on a specific result.",
};

export const TOOLS: Record<Mode, ToolPage> = {
  convert: {
    mode: "convert",
    path: "/",
    name: "Image converter",
    title: "Private Image Converter & Media Tools",
    description:
      "Convert images between PNG, JPG, WebP, AVIF, HEIC, SVG, ICO, TIFF, GIF and PDF in your browser. Free, no sign-up, no uploads: files stay on your device.",
    h1: "Free image converter that never uploads your files",
    lead: "Change an image's format without compressing or resizing it, entirely on your device.",
    keywords: [
      "image converter",
      "convert image format",
      "heic to jpg",
      "webp to png",
      "png to jpg",
      "private image converter",
    ],
    steps: [
      "Drop, paste or pick one or more images (HEIC, TIFF, SVG, ICO and PDF pages included).",
      "Choose the output format and, for JPG, WebP or AVIF, the quality.",
      "Press Convert, then download each result or everything as a ZIP.",
    ],
    features: [
      "Batch conversion with per-file progress and one-click ZIP export",
      "Before/after compare slider for every result",
      "EXIF metadata (GPS, camera, timestamps) is stripped on re-encode",
      "Each PDF page becomes its own image",
    ],
    formats:
      "Input: PNG, JPG, WebP, AVIF, BMP, GIF, TIFF, HEIC/HEIF, SVG, ICO and PDF. Output: PNG, JPG, WebP, AVIF, BMP, GIF, TIFF, ICO, SVG and PDF.",
    questions: [
      PRIVACY_QA,
      {
        q: "Does converting reduce image quality?",
        a: "Converting to PNG, TIFF or BMP is lossless. JPG, WebP and AVIF are lossy formats, so you pick a quality level; 90% is visually identical to the original for most photos.",
      },
      {
        q: "Why can't I export AVIF?",
        a: "AVIF encoding depends on your browser. Chrome and Edge can encode it; if yours can't, the tool tells you and you can choose WebP, which is widely supported.",
      },
    ],
  },
  upscale: {
    mode: "upscale",
    path: "/image-upscaler",
    name: "Image upscaler",
    title: "Free 4K Image Upscaler, Private and In-Browser",
    description:
      "Upscale images to 4K UHD with gamma-correct Lanczos resampling, denoise and halo-free sharpening. Runs in your browser: no uploads, no sign-up, free.",
    h1: "Upscale images to 4K in your browser",
    lead: "Enlarge photos and graphics up to 3840 px on the long edge with sharpening, without sending them anywhere.",
    keywords: [
      "image upscaler",
      "upscale image to 4k",
      "enlarge image",
      "increase image resolution",
      "lanczos upscaling",
    ],
    steps: [
      "Add the images you want to enlarge.",
      "Pick 4K UHD, a fixed multiple (1.5× to 4×) or a custom width, and tune denoise, clarity and sharpening.",
      "Press Upscale and compare the result against the original with the slider.",
    ],
    features: [
      "Lanczos (a = 3) resampling in linear light so colours stay accurate",
      "Optional denoise before enlarging so noise isn't magnified",
      "Noise-gated clarity that avoids amplifying JPEG blocking",
      "Thresholded sharpening that crisps edges without halos",
    ],
    formats:
      "Any supported image in; PNG, JPG, WebP, AVIF, BMP, GIF, TIFF, ICO, SVG or PDF out.",
    questions: [
      PRIVACY_QA,
      {
        q: "Is this AI upscaling?",
        a: "No. It uses classical, deterministic resampling and sharpening. It makes existing detail larger and crisper, but it doesn't invent detail the way a generative super-resolution model does, so it never hallucinates faces or text.",
      },
      {
        q: "What is the largest size I can upscale to?",
        a: "Up to 3840 px on the long edge (4K UHD). Very large outputs use a lot of memory, so phones may be slower than desktops.",
      },
    ],
  },
  optimize: {
    mode: "optimize",
    path: "/image-compressor",
    name: "Image compressor",
    title: "Compress Images to a Target Size in KB, Free",
    description:
      "Compress JPG, PNG and WebP images to a quality level or an exact size in KB, with AVIF and WebP output and an optional width cap. Private and in-browser.",
    h1: "Compress images to a quality or an exact size in KB",
    lead: "Shrink images for the web, email or upload limits. A binary search finds the best quality that fits your target size.",
    keywords: [
      "image compressor",
      "compress image to 100kb",
      "reduce image size",
      "compress jpg",
      "avif compressor",
    ],
    steps: [
      "Add your images.",
      "Choose Quality mode, or Size mode and enter a target in KB. Optionally cap the width.",
      "Press Optimize; each card shows the saving and the quality that was used.",
    ],
    features: [
      "Target-size mode searches for the highest quality under your limit",
      "AVIF, WebP and JPG output with an optional maximum width",
      "Shows exact before/after sizes and percentage saved",
      "Metadata is removed, which often saves extra kilobytes",
    ],
    formats:
      "Any supported image in; AVIF, WebP or JPG out (plus the other Convert formats).",
    questions: [
      PRIVACY_QA,
      {
        q: "How do I compress an image to exactly 100 KB?",
        a: "Switch to Size mode and enter 100. The optimizer tries quality levels until it finds the highest one that comes in under 100 KB. If even the lowest quality is too big, cap the width as well.",
      },
      {
        q: "Which format gives the smallest files?",
        a: "AVIF usually produces the smallest file at the same visual quality, followed by WebP and then JPG. Use JPG when you need the widest compatibility.",
      },
    ],
  },
  watermark: {
    mode: "watermark",
    path: "/gemini-watermark-remover",
    name: "Gemini watermark remover",
    title: "Remove the Gemini Watermark from AI Images",
    description:
      "Remove the visible Gemini logo from AI-generated images by exactly reversing its alpha blend. No generative fill, no uploads, and lossless at native sizes.",
    h1: "Remove the visible Gemini watermark, losslessly",
    lead: "Strip Gemini's corner logo by solving the alpha-blend equation for the original pixels, not by painting over them.",
    keywords: [
      "gemini watermark remover",
      "remove gemini watermark",
      "gemini logo remover",
      "ai image watermark",
    ],
    steps: [
      "Add images generated by Gemini (PNG, JPG or WebP).",
      "Press Remove; the tool locates the mark from Gemini's known output sizes.",
      "Use the compare slider to check the corner, then download.",
    ],
    features: [
      "Reverse alpha blending with calibrated alpha maps, not inpainting",
      "Lossless at Gemini's native output sizes",
      "Local re-fit cleans faint residue on resized images",
      "Works on batches, entirely offline once loaded",
    ],
    formats: "PNG, JPG and WebP in and out.",
    questions: [
      PRIVACY_QA,
      {
        q: "Does this remove SynthID?",
        a: "No. Only the visible corner logo is removed. Invisible watermarks such as SynthID are embedded in the image signal and are not affected.",
      },
      {
        q: "Why is the result exact instead of blurred?",
        a: "Gemini composites its logo with standard alpha blending. Knowing the logo and its alpha map, the original pixel equals (watermarked − α·logo) / (1 − α), so the tool recovers it directly instead of guessing.",
      },
    ],
  },
  ailabel: {
    mode: "ailabel",
    path: "/ai-label-remover",
    name: "AI label remover",
    title: "Remove AI Labels and C2PA Metadata from Images",
    description:
      "Strip the C2PA Content Credentials, IPTC and XMP tags behind “Made with AI” labels from JPG, PNG and WebP images. Pixels stay untouched and nothing is uploaded.",
    h1: "Remove AI labels from image metadata",
    lead: "Rewrite the file without its provenance metadata and keep every pixel exactly as it was.",
    keywords: [
      "remove ai label",
      "ai label remover",
      "remove made with ai label",
      "remove c2pa metadata",
      "content credentials remover",
    ],
    steps: [
      "Add JPG, PNG or WebP images (AVIF, HEIC and others work too).",
      "Choose AI labels only, or all metadata including camera and GPS data.",
      "Press Remove; each card lists what was found, then download.",
    ],
    features: [
      "Removes C2PA Content Credentials, IPTC DigitalSourceType and XMP tags",
      "Strips Stable Diffusion and ComfyUI prompt data from PNG text chunks",
      "Names the generator found in the metadata, such as Midjourney or Firefly",
      "Lossless for JPG, PNG and WebP: the image data is copied byte for byte",
      "Checks the output again and fails loudly if a label survived",
    ],
    formats:
      "JPG, PNG and WebP rewritten losslessly; AVIF, HEIC, GIF, TIFF and BMP saved as PNG.",
    questions: [
      PRIVACY_QA,
      {
        q: "Will this stop platforms from labelling my image as AI?",
        a: "It removes what the file says about itself, which is what most labels are based on. It cannot remove watermarks hidden in the pixels, such as Google's SynthID, and a platform may still detect AI imagery by analysing the picture.",
      },
      {
        q: "Does removing the metadata reduce quality?",
        a: "No. For JPG, PNG and WebP the compressed image data is copied unchanged, so the pixels are identical. Only formats the tool cannot rewrite, such as AVIF and HEIC, are re-encoded, and those are saved as lossless PNG.",
      },
    ],
  },
  video: {
    mode: "video",
    path: "/video-converter",
    name: "Video converter",
    title: "Video Converter, Trimmer and GIF Maker",
    description:
      "Convert video to MP4, WebM or GIF, trim clips, crop to an aspect ratio, change frame rate and mute audio with FFmpeg running in your browser. No uploads.",
    h1: "Convert, trim and crop video in your browser",
    lead: "FFmpeg compiled to WebAssembly does the work locally, so even long clips never leave your device.",
    keywords: [
      "video converter",
      "mp4 to gif",
      "mov to mp4",
      "trim video online",
      "webm converter",
    ],
    steps: [
      "Add a video (MP4, MOV, WebM, MKV and more).",
      "Pick MP4 (H.264), WebM (VP9) or GIF, then set trim points, crop, frame rate or mute.",
      "Press Convert. FFmpeg loads once (about 31 MB) and is cached for next time.",
    ],
    features: [
      "MP4 (H.264), WebM (VP9) and animated GIF output",
      "Trim by start and end time, crop to common aspect ratios",
      "Change frame rate and remove the audio track",
      "Inline preview of the finished clip",
    ],
    formats: "MP4, MOV, WebM, MKV, AVI, M4V and more in; MP4, WebM or GIF out.",
    questions: [
      PRIVACY_QA,
      {
        q: "Why is the first conversion slower?",
        a: "The first time you use the Video tool, the browser downloads FFmpeg.wasm (about 31 MB) from this site. After that it's cached, and conversion speed depends on your device.",
      },
      {
        q: "How do I turn a video into a GIF?",
        a: "Choose GIF as the output, trim to the part you want and lower the frame rate if the file is large. Short clips of a few seconds make the best GIFs.",
      },
    ],
  },
  documents: {
    mode: "documents",
    path: "/document-converter",
    name: "Document converter",
    title: "Convert Word, PDF, Markdown, Excel and CSV",
    description:
      "Convert DOCX, ODT, RTF, PDF, Markdown, HTML and TXT, plus XLSX, CSV and ODS spreadsheets, in either direction. Runs in your browser with no uploads.",
    h1: "Convert documents and spreadsheets without uploading them",
    lead: "Two-way conversion between Word, Markdown, HTML, plain text and PDF, and between Excel, CSV and ODS, with tables bridging the two.",
    keywords: [
      "document converter",
      "docx to markdown",
      "markdown to docx",
      "xlsx to csv",
      "csv to excel",
      "html to markdown",
    ],
    steps: [
      "Add a document or spreadsheet.",
      "Pick the target format from the list of conversions that file supports.",
      "Convert and download. Batches export as a ZIP.",
    ],
    features: [
      "Documents: DOCX, ODT, RTF, PDF, Markdown, HTML and TXT",
      "Spreadsheets: XLSX, CSV and ODS",
      "Table bridge: convert an XLSX sheet to Markdown or an HTML table to CSV",
      "PowerPoint (.pptx) text import",
    ],
    formats:
      "DOCX, ODT, RTF, PDF, MD, HTML, TXT, XLSX, CSV and ODS in both directions; PPTX as input.",
    questions: [
      PRIVACY_QA,
      {
        q: "Does PDF conversion keep the layout?",
        a: "No. PDF conversion is text-based: headings, paragraphs and lists come through, but page layout, images and fonts do not. For layout-exact work, use the PDF tools instead.",
      },
      {
        q: "Can I export PowerPoint files?",
        a: "Not yet. .pptx files can be imported as text, but exporting to .pptx or legacy .ppt isn't supported.",
      },
    ],
  },
  pdftools: {
    mode: "pdftools",
    path: "/pdf-tools",
    name: "PDF tools",
    title: "Merge, Split and Rotate PDF Pages Privately",
    description:
      "Merge PDFs, split or extract pages, remove, reorder and rotate pages, crop margins and add page numbers, all in your browser. Free, private and no sign-up.",
    h1: "Merge, split and edit PDF pages in your browser",
    lead: "Rearrange and combine PDFs page by page with pdf-lib, without uploading a single file.",
    keywords: [
      "merge pdf",
      "split pdf",
      "rotate pdf pages",
      "add page numbers to pdf",
      "reorder pdf pages",
      "private pdf editor",
    ],
    steps: [
      "Add one or more PDF files.",
      "Choose an action: merge, split, remove, extract, reorder, rotate, crop margins or number pages.",
      "Preview the page order and download the new PDF.",
    ],
    features: [
      "Merge any number of PDFs in the order you choose",
      "Split into single pages or extract a page range",
      "Rotate, remove and reorder individual pages",
      "Crop margins and stamp page numbers",
    ],
    formats: "PDF in, PDF out.",
    questions: [
      PRIVACY_QA,
      {
        q: "Can I edit the text inside a PDF?",
        a: "No. These tools work on whole pages: combining, splitting, rotating and numbering them. They don't change or reflow the text on a page.",
      },
      {
        q: "Is there a page or file limit?",
        a: "There's no artificial limit. Very large PDFs are bounded only by your device's memory.",
      },
    ],
  },
};

/** Tools in navigation order. */
export const TOOL_LIST: ToolPage[] = [
  TOOLS.convert,
  TOOLS.upscale,
  TOOLS.optimize,
  TOOLS.watermark,
  TOOLS.ailabel,
  TOOLS.video,
  TOOLS.documents,
  TOOLS.pdftools,
];

/** Tools with their own route (everything except Convert, which is "/"). */
export const ROUTED_TOOLS = TOOL_LIST.filter((t) => t.path !== "/");

export function toolBySlug(slug: string): ToolPage | undefined {
  return ROUTED_TOOLS.find((t) => t.path === `/${slug}`);
}

// ---------------------------------------------------------------------------
// Format conversion pages (/convert/<from>-to-<to>)
// ---------------------------------------------------------------------------

export interface ConvertPair {
  slug: string;
  fromLabel: string;
  toLabel: string;
  /** Output format preselected in the Convert tool. */
  to: ImageFormat;
  /** JPEG file extension preselected, for pairs where `.jpg` vs `.jpeg` matters. */
  ext?: JpegExt;
  title: string;
  description: string;
  h1: string;
  lead: string;
  /** Things specific to this pair that a user should know. */
  notes: string[];
}

function pair(
  from: string,
  to: ImageFormat,
  toLabel: string,
  description: string,
  lead: string,
  notes: string[],
  ext?: JpegExt,
): ConvertPair {
  return {
    slug: `${from.toLowerCase()}-to-${toLabel.toLowerCase()}`,
    fromLabel: from,
    toLabel,
    to,
    ...(ext && { ext }),
    title: `${from} to ${toLabel} Converter, Free and Private`,
    description,
    h1: `Convert ${from} to ${toLabel} in your browser`,
    lead,
    notes,
  };
}

/**
 * A deliberately small, curated set: high-intent pairs where each page has
 * something specific to say. Not a format × format matrix.
 */
export const CONVERT_PAIRS: ConvertPair[] = [
  pair(
    "HEIC",
    "jpeg",
    "JPG",
    "Convert iPhone HEIC photos to JPG in your browser. Batch convert, strip location data and download a ZIP. Free, no sign-up, and no uploads.",
    "Turn iPhone and iPad photos into JPGs that open everywhere, without sending your camera roll to a server.",
    [
      "HEIC is the default photo format on iPhones since iOS 11. Many Windows apps, websites and printers still can't open it; JPG works everywhere.",
      "iPhone photos usually carry GPS coordinates. Re-encoding removes EXIF data, and each card flags files that had a location embedded.",
      "A quality of 90% keeps photos visually identical while staying close to the original HEIC file size.",
    ],
  ),
  pair(
    "HEIC",
    "png",
    "PNG",
    "Convert HEIC images to lossless PNG without uploading them. Ideal for editing iPhone photos and screenshots. Free, private and runs in your browser.",
    "Get a lossless PNG from an iPhone HEIC file, ready for editing software that doesn't read HEIC.",
    [
      "PNG is lossless, so nothing is lost on conversion, but expect files several times larger than the HEIC original.",
      "Choose PNG over JPG when you plan to edit the image further and want to avoid compounding compression.",
      "For Live Photos, the still image is converted; the motion clip is a separate file and isn't affected.",
    ],
  ),
  pair(
    "WebP",
    "png",
    "PNG",
    "Convert WebP images to PNG with transparency preserved. Batch convert in your browser with no uploads, no watermark and no sign-up.",
    "Save WebP images from the web as PNGs that older editors and apps can open, keeping any transparency.",
    [
      "Transparent WebP images stay transparent: PNG supports a full alpha channel.",
      "Animated WebP files are converted as a single still frame.",
      "If the WebP was lossy, the PNG preserves exactly what you see but can't restore detail lost earlier.",
    ],
  ),
  pair(
    "WebP",
    "jpeg",
    "JPG",
    "Convert WebP to JPG for apps and sites that don't accept WebP. Pick the quality, batch convert and download a ZIP. Private and in-browser.",
    "Turn WebP downloads into JPGs that upload forms, email clients and older software accept.",
    [
      "JPG has no transparency, so transparent areas are flattened onto white.",
      "Use a quality of 85–92% for photos; lower values shrink files at the cost of visible artefacts.",
      "Batch-convert a whole folder of WebP images at once and download them as one ZIP.",
    ],
  ),
  pair(
    "PNG",
    "jpeg",
    "JPG",
    "Convert PNG to JPG to shrink screenshots and photos for email and the web. Adjustable quality, batch support and no uploads. Free and private.",
    "Make large PNG photos and screenshots small enough to email or upload, right on your device.",
    [
      "PNG is lossless and can be huge for photographs; JPG is often 5–10× smaller at a quality you won't notice.",
      "JPG has no transparency, so transparent areas turn white. Keep logos and icons as PNG or WebP instead.",
      "For text-heavy screenshots, a high quality (90%+) keeps lettering sharp.",
    ],
  ),
  pair(
    "JPG",
    "png",
    "PNG",
    "Convert JPG to PNG for lossless editing and further processing. Batch convert in your browser: no uploads, no sign-up and no watermark.",
    "Switch a JPG to lossless PNG before editing, so further saves don't add new compression artefacts.",
    [
      "Converting to PNG stops further quality loss, but it can't remove artefacts already in the JPG.",
      "PNG files are larger. That's expected: the format stores every pixel exactly.",
      "Camera metadata such as GPS location is dropped during conversion.",
    ],
  ),
  pair(
    "PNG",
    "webp",
    "WebP",
    "Convert PNG to WebP for faster websites. Smaller files with transparency kept, adjustable quality and batch support. Private, in your browser.",
    "Cut page weight by serving WebP instead of PNG, with transparency intact.",
    [
      "WebP supports transparency, so it's a drop-in replacement for PNG logos and UI graphics.",
      "Lossy WebP at 80–90% is typically far smaller than PNG for photographic content.",
      "All modern browsers support WebP, which helps Core Web Vitals such as LCP.",
    ],
  ),
  pair(
    "JPG",
    "webp",
    "WebP",
    "Convert JPG to WebP to make images smaller for the web at the same visual quality. Batch convert privately in your browser with no uploads.",
    "Re-encode JPG photos as WebP for lighter pages and faster loading.",
    [
      "WebP is usually 25–35% smaller than JPG at similar visual quality.",
      "Start at 80% quality and use the compare slider to check for visible differences.",
      "For an exact file-size budget, use the image compressor's target-size mode instead.",
    ],
  ),
  pair(
    "JPG",
    "avif",
    "AVIF",
    "Convert JPG photos to AVIF for the smallest web images at high quality. Adjustable quality and batch export, all private in your browser.",
    "Squeeze JPG photos into AVIF, the most efficient image format modern browsers support.",
    [
      "AVIF is often around half the size of a JPG at similar visual quality.",
      "Encoding AVIF needs browser support: current Chrome and Edge can encode it; the panel tells you if yours can't.",
      "AVIF encoding is slower than JPG or WebP, so large batches take a little longer.",
    ],
  ),
  pair(
    "JPG",
    "gif",
    "GIF",
    "Convert JPG images to GIF for older apps, forums and tools that expect GIF files. Batch convert in your browser with no uploads or sign-up.",
    "Turn a JPG into a GIF for places that only accept GIF, without leaving your browser.",
    [
      "GIF is limited to 256 colours, so photos can show banding or dithering; graphics and simple images convert best.",
      "The result is a single-frame still GIF, not an animation.",
      "GIF files of photos are often larger than the JPG original, despite the reduced colours.",
    ],
  ),
  pair(
    "JPG",
    "bmp",
    "BMP",
    "Convert JPG to BMP for legacy software, embedded displays and tools that need uncompressed bitmaps. Free, private and runs in your browser.",
    "Get an uncompressed BMP from a JPG for older Windows apps and hardware that can't read JPEG.",
    [
      "The BMP is uncompressed 24-bit, so expect it to be many times larger than the JPG.",
      "BMP stores pixels exactly, so it keeps the JPG as it looks now, including any existing artefacts.",
      "Useful for microcontroller displays, old Windows programs and tools that only read bitmaps.",
    ],
  ),
  pair(
    "JPG",
    "tiff",
    "TIFF",
    "Convert JPG images to TIFF for print workflows, archiving and DTP software. Batch convert privately in your browser with no uploads.",
    "Save JPGs as TIFF files for print shops, layout software and archival workflows that require TIFF.",
    [
      "The TIFF is written uncompressed, so files are large but lossless from this point on.",
      "Converting to TIFF doesn't raise the quality of a JPG; it only prevents further compression loss.",
      "Many printers and publishing tools prefer TIFF for its predictable, lossless pixels.",
    ],
  ),
  pair(
    "AVIF",
    "jpeg",
    "JPG",
    "Convert AVIF images to JPG for apps that can't open AVIF yet. Adjustable quality and batch export, all in your browser with no uploads.",
    "Make AVIF images usable in older software, upload forms and editors that only understand JPG.",
    [
      "AVIF is very efficient, so the JPG will usually be larger for the same visual quality.",
      "Decoding uses your browser's built-in AVIF support, available in all current major browsers.",
      "Transparent AVIF areas are flattened onto white, since JPG has no alpha channel.",
    ],
  ),
  pair(
    "AVIF",
    "png",
    "PNG",
    "Convert AVIF images to PNG with transparency kept, for editors and apps that can't open AVIF. Batch convert privately in your browser.",
    "Get a lossless PNG from an AVIF so any image editor, document or older app can use it.",
    [
      "Transparent AVIF images stay transparent, since PNG has a full alpha channel.",
      "Expect the PNG to be much larger: AVIF is one of the most compact formats, and PNG stores every pixel.",
      "Animated AVIF files are converted as a single still frame.",
    ],
  ),
  pair(
    "AVIF",
    "webp",
    "WebP",
    "Convert AVIF to WebP for wider app and CMS support while keeping files small and transparency intact. Private, free and in your browser.",
    "Switch AVIF images to WebP for platforms and plugins that accept WebP but not yet AVIF.",
    [
      "WebP is accepted by more content systems, email builders and image tools than AVIF.",
      "WebP files are usually somewhat larger than AVIF at the same visual quality; 85% is a good starting point.",
      "Both formats support transparency, so cut-out images keep their transparent background.",
    ],
  ),
  pair(
    "WebP",
    "avif",
    "AVIF",
    "Convert WebP to AVIF to shrink web images further at the same visual quality. Batch convert in your browser with no uploads or sign-up.",
    "Re-encode WebP images as AVIF to squeeze extra bytes out of already-optimised pages.",
    [
      "AVIF is often 20–30% smaller than WebP for photos at a similar visual quality.",
      "Re-encoding an already lossy WebP adds a second round of compression, so keep quality at 70% or above.",
      "If your browser can't encode AVIF, the panel says so; current Chrome and Edge can.",
    ],
  ),
  pair(
    "PNG",
    "avif",
    "AVIF",
    "Convert PNG to AVIF for much smaller web images with transparency kept. Adjustable quality and batch export, all private in your browser.",
    "Replace heavy PNG photos and graphics with AVIF files that load faster on modern browsers.",
    [
      "AVIF keeps alpha transparency, so it can replace PNG cut-outs and UI graphics.",
      "For photographic PNGs, AVIF is commonly a tenth of the size or less.",
      "All current major browsers display AVIF; keep a PNG or WebP fallback only for very old ones.",
    ],
  ),
  // ---- WebP to every other output ----
  pair(
    "WebP",
    "gif",
    "GIF",
    "Convert WebP images to GIF for forums, chat apps and old software that only take GIF. Batch convert in your browser: no uploads, no sign-up.",
    "Turn a WebP into a GIF still for places that accept GIF but not WebP.",
    [
      "Animated WebP files become a single-frame GIF, not an animation.",
      "GIF's 256-colour palette can band smooth WebP gradients; flat graphics convert cleanly.",
      "GIF transparency is on or off per pixel, so soft WebP edges become hard edges.",
    ],
  ),
  pair(
    "WebP",
    "bmp",
    "BMP",
    "Convert WebP to BMP for legacy Windows programs and devices that need plain bitmaps. Free, private and runs entirely in your browser.",
    "Get an uncompressed bitmap from a WebP for older tools that can't decode WebP.",
    [
      "A WebP that weighs a few kilobytes can become a BMP of several megabytes, since BMP isn't compressed.",
      "BMP has no transparency here, so transparent WebP areas are filled with white.",
      "Good for embedded screens, old Windows apps and scripts that read raw bitmaps.",
    ],
  ),
  pair(
    "WebP",
    "tiff",
    "TIFF",
    "Convert WebP images to TIFF for print, scanning archives and desktop publishing software. Batch convert privately, with no uploads.",
    "Move web images into print and DTP workflows that expect TIFF rather than WebP.",
    [
      "Print shops and layout tools such as InDesign and QuarkXPress commonly ask for TIFF.",
      "The TIFF is uncompressed and keeps the WebP's transparency.",
      "Converting can't restore detail a lossy WebP already discarded, but it adds no further loss.",
    ],
  ),
  pair(
    "WebP",
    "ico",
    "ICO",
    "Convert WebP to ICO to make a favicon or Windows icon with sizes from 16 to 256 px in one file. Transparency kept. Free and in-browser.",
    "Make a favicon.ico from a WebP logo, keeping its transparent background.",
    [
      "WebP logos with transparency make clean icons; the transparency carries into every icon size.",
      "Use a WebP of at least 256 px so the largest icon size is included.",
      "Browsers fetch /favicon.ico by default, so an ICO still matters even if your site serves WebP.",
    ],
  ),
  pair(
    "WebP",
    "svg",
    "SVG",
    "Convert WebP to an SVG file for tools that only import SVG, such as some cutting and design apps. The image is embedded, not traced.",
    "Wrap a WebP in an SVG for design tools, icon systems or uploads that insist on .svg files.",
    [
      "The WebP's pixels are embedded inside the SVG as a PNG; it isn't turned into vector paths.",
      "Scaling the SVG up enlarges the pixels, just as scaling the original WebP would.",
      "Handy for apps and CMS fields that accept only SVG uploads.",
    ],
  ),
  pair(
    "WebP",
    "pdf",
    "PDF",
    "Convert WebP images to PDF documents, one page per image, ready to print or attach. Free, private and in your browser, with batch support.",
    "Put WebP images into PDFs that anyone can open, print or attach to a form.",
    [
      "Each WebP becomes its own one-page PDF, sized to the image.",
      "Transparent WebP areas print as white in the PDF.",
      "Combine the pages into one document afterwards with the PDF tools' merge.",
    ],
  ),
  // ---- every other input to WebP ----
  pair(
    "GIF",
    "webp",
    "WebP",
    "Convert GIF images to WebP for smaller files with full colour support and transparency. Batch convert in your browser with no uploads.",
    "Swap GIF stills for WebP images that are smaller and not limited to 256 colours.",
    [
      "Only the first frame of an animated GIF is converted; the WebP is a still image.",
      "WebP stores far more colours than GIF, but it can't add colour detail the GIF never had.",
      "GIF transparency carries over to the WebP.",
    ],
  ),
  pair(
    "BMP",
    "webp",
    "WebP",
    "Convert BMP bitmaps to WebP to cut their size dramatically for websites and sharing. Adjustable quality and batch export, private and free.",
    "Shrink large uncompressed BMP files into WebP images ready for the web.",
    [
      "An uncompressed BMP often shrinks to a few percent of its size as WebP.",
      "Use 90% or higher for screenshots and pixel art to keep edges clean.",
      "WebP opens in every modern browser and most current image apps.",
    ],
  ),
  pair(
    "TIFF",
    "webp",
    "WebP",
    "Convert TIFF scans and exports to WebP for fast-loading web images. Adjustable quality, batch support and no uploads. Free and private.",
    "Turn print-size TIFFs into lightweight WebP images for websites and online galleries.",
    [
      "A large TIFF scan can drop from tens of megabytes to well under one as WebP.",
      "Only the first page of a multi-page TIFF is converted.",
      "WebP keeps TIFF transparency, unlike JPG.",
    ],
  ),
  pair(
    "HEIC",
    "webp",
    "WebP",
    "Convert iPhone HEIC photos to WebP for websites and apps. Smaller than JPG at similar quality, with batch export. Private, no uploads.",
    "Publish iPhone photos on the web as WebP without uploading your camera roll anywhere.",
    [
      "WebP is typically smaller than a JPG of the same HEIC photo, which helps page speed.",
      "Location data embedded by the iPhone is removed when the photo is re-encoded.",
      "In Chrome, Edge and Firefox the HEIC is decoded by a bundled decoder; Safari decodes it natively.",
    ],
  ),
  pair(
    "SVG",
    "webp",
    "WebP",
    "Convert SVG graphics to WebP images for sites and apps that need a raster file. Transparency kept, small files, free and in your browser.",
    "Rasterise SVG icons and illustrations into compact WebP images.",
    [
      "WebP keeps the SVG's transparent background, so icons sit cleanly on any colour.",
      "Small SVGs are rendered at 1024 px on the long edge for a sharp result.",
      "Lossless-looking results come from high quality settings (95%+) on flat-colour artwork.",
    ],
  ),
  pair(
    "ICO",
    "webp",
    "WebP",
    "Convert ICO icons and favicons to WebP images with transparency kept. The largest icon size is used. Private, free and in your browser.",
    "Extract an icon from an ICO file as a WebP image for web pages and design tools.",
    [
      "The WebP is made from the largest image stored in the icon.",
      "Icon transparency, including classic bitmap masks, is preserved.",
      "Icons are small, so the WebP is usually only a few kilobytes.",
    ],
  ),
  pair(
    "PDF",
    "webp",
    "WebP",
    "Convert PDF pages to WebP images for web pages, docs sites and previews. Each page becomes a WebP. Private, in your browser, no uploads.",
    "Render each PDF page to a lightweight WebP image for embedding on the web.",
    [
      "Every page is rendered at twice its size for sharp text, then saved as its own WebP.",
      "WebP is usually much smaller than PNG for page images with photos.",
      "Choose a high quality (90%+) for text-heavy pages so letters stay crisp.",
    ],
  ),
  // ---- AVIF to every other output ----
  pair(
    "AVIF",
    "gif",
    "GIF",
    "Convert AVIF images to GIF for older apps, forums and messengers that don't open AVIF. Batch convert in your browser, free and private.",
    "Make a GIF still from an AVIF for software that predates AVIF support.",
    [
      "Animated AVIF files become a single-frame GIF.",
      "AVIF's wide colour range is reduced to GIF's 256 colours, so photos may show dithering.",
      "Soft transparent edges in an AVIF become hard-edged in the GIF.",
    ],
  ),
  pair(
    "AVIF",
    "bmp",
    "BMP",
    "Convert AVIF to BMP for legacy software and hardware that only reads bitmap images. Free, private and processed entirely in your browser.",
    "Decode an AVIF into a plain bitmap that old Windows programs and devices can display.",
    [
      "The BMP is uncompressed, so it can be a hundred times the size of the AVIF.",
      "AVIF transparency is flattened onto white in the BMP.",
      "Your browser's built-in AVIF decoder reads the file, so nothing extra is downloaded.",
    ],
  ),
  pair(
    "AVIF",
    "tiff",
    "TIFF",
    "Convert AVIF images to TIFF for printing, archiving and publishing software that doesn't read AVIF. Batch convert privately, no uploads.",
    "Bring AVIF images into print and archive workflows built around TIFF.",
    [
      "Most print and prepress software reads TIFF but not AVIF yet.",
      "The TIFF keeps the AVIF's transparency and is stored uncompressed.",
      "High-bit-depth AVIF colour is saved as 8 bits per channel in the TIFF.",
    ],
  ),
  pair(
    "AVIF",
    "ico",
    "ICO",
    "Convert AVIF to ICO to create favicons and Windows icons from 16 to 256 px in one file, with transparency kept. Free and in your browser.",
    "Build a favicon.ico from an AVIF logo without installing an icon editor.",
    [
      "Every icon size in the ICO is generated from the AVIF and keeps its transparency.",
      "Windows and older browsers can't use AVIF as an icon, but they all read ICO.",
      "A square AVIF of 256 px or more gives the full set of icon sizes.",
    ],
  ),
  pair(
    "AVIF",
    "svg",
    "SVG",
    "Convert AVIF to an SVG file for design tools and uploads that accept only SVG. The image is embedded as pixels. Private and in-browser.",
    "Package an AVIF image as an SVG for tools that won't import AVIF directly.",
    [
      "The AVIF is embedded as a PNG inside the SVG; no vector tracing takes place.",
      "Because PNG is larger than AVIF, the SVG will be bigger than the original file.",
      "Useful for design apps that import SVG but can't decode AVIF.",
    ],
  ),
  pair(
    "AVIF",
    "pdf",
    "PDF",
    "Convert AVIF images to PDF, one page per image, for printing, sharing or attaching to forms. Free, private and runs in your browser.",
    "Turn AVIF images into PDFs that open on any device, even ones without AVIF support.",
    [
      "PDF readers everywhere can show the result, unlike AVIF on older systems.",
      "Each AVIF becomes a single page fitted exactly to the image.",
      "Transparent parts of the AVIF appear white on the PDF page.",
    ],
  ),
  // ---- every other input to AVIF ----
  pair(
    "GIF",
    "avif",
    "AVIF",
    "Convert GIF images to AVIF for much smaller web graphics with full colour support. Batch convert in your browser with no uploads.",
    "Replace GIF stills with AVIF images that are a fraction of the size.",
    [
      "An animated GIF is converted to a still AVIF of its first frame.",
      "AVIF is usually far smaller than GIF for the same image.",
      "The GIF's on/off transparency is kept in the AVIF.",
    ],
  ),
  pair(
    "BMP",
    "avif",
    "AVIF",
    "Convert BMP bitmaps to AVIF, the most compact modern image format, for the web. Adjustable quality and batch export, private and free.",
    "Compress large BMP bitmaps into tiny AVIF files for websites.",
    [
      "An uncompressed BMP typically shrinks by over 95% as AVIF.",
      "For screenshots, raise the quality to around 85% to keep text sharp in AVIF.",
      "AVIF encoding is slower than other formats, so large BMP batches take a moment.",
    ],
  ),
  pair(
    "TIFF",
    "avif",
    "AVIF",
    "Convert TIFF images to AVIF to shrink scans and exports for the web while keeping transparency. Free, private, no uploads.",
    "Turn bulky TIFF files into small AVIF images for websites and online portfolios.",
    [
      "TIFF scans that are tens of megabytes often become a few hundred kilobytes as AVIF.",
      "The first page of a multi-page TIFF is the one converted to AVIF.",
      "Keep the TIFF as your archive master and publish the AVIF.",
    ],
  ),
  pair(
    "HEIC",
    "avif",
    "AVIF",
    "Convert iPhone HEIC photos to AVIF for the web: similar efficiency, much wider browser support. Batch convert privately in your browser.",
    "Publish iPhone photos online as AVIF, which every modern browser can display, unlike HEIC.",
    [
      "HEIC and AVIF compress similarly well, but browsers other than Safari can't show HEIC.",
      "GPS location from the iPhone is dropped in the AVIF.",
      "Encode with Chrome or Edge, which can write AVIF; the panel warns if your browser can't.",
    ],
  ),
  pair(
    "SVG",
    "avif",
    "AVIF",
    "Convert SVG graphics to AVIF images for the smallest raster files on modern sites. Transparency kept, free and in your browser.",
    "Rasterise SVG artwork into AVIF images for pages that need a bitmap.",
    [
      "AVIF keeps the SVG's transparent background.",
      "Very small SVGs are rendered up to 1024 px before encoding, so the AVIF stays sharp.",
      "Flat-colour SVG artwork can show soft edges in lossy AVIF; use 90%+ quality.",
    ],
  ),
  pair(
    "ICO",
    "avif",
    "AVIF",
    "Convert ICO icon files to AVIF images with transparency kept. The largest icon in the file is used. Free, private and in your browser.",
    "Pull the biggest image out of an ICO and save it as a compact AVIF.",
    [
      "The largest, highest-colour image in the ICO is the one converted.",
      "Both PNG-based and bitmap icons are supported, transparency included.",
      "For a bigger AVIF than the icon holds, upscale it first in the image upscaler.",
    ],
  ),
  pair(
    "PDF",
    "avif",
    "AVIF",
    "Convert PDF pages to AVIF images, one per page, for compact web previews and archives. Private, in your browser, with batch support.",
    "Render each PDF page to a small AVIF image for previews and galleries.",
    [
      "Each page is rendered locally with pdf.js and saved as its own AVIF.",
      "AVIF page images are often smaller than WebP or JPG at the same sharpness.",
      "Confidential PDFs never leave your device during conversion.",
    ],
  ),
  pair(
    "TIFF",
    "jpeg",
    "JPG",
    "Convert TIFF scans and camera files to JPG in your browser. Shrink huge files for sharing with adjustable quality. Free, private, no uploads.",
    "Turn large TIFF scans and exports into shareable JPGs without installing anything.",
    [
      "TIFF files from scanners and cameras are often uncompressed; a JPG can be a small fraction of the size.",
      "TIFFs are decoded locally with UTIF. For multi-page TIFFs, the first page is converted.",
      "Keep the TIFF original for archiving and use the JPG for sharing.",
    ],
  ),
  pair(
    "PDF",
    "jpeg",
    "JPG",
    "Convert PDF pages to JPG images in your browser. Every page becomes its own image, with batch ZIP download. Free, private, no uploads.",
    "Render each page of a PDF to a JPG image, ready for slides, chats or social posts.",
    [
      "Every page becomes a separate JPG, numbered in page order.",
      "Pages are rendered locally with pdf.js, so confidential documents stay on your device.",
      "Need a lossless page image instead? Pick PNG as the output.",
    ],
  ),
  pair(
    "BMP",
    "jpeg",
    "JPG",
    "Convert BMP bitmaps to JPG to shrink them for email, chat and the web. Adjustable quality and batch ZIP download. Free, private, no uploads.",
    "Turn bulky uncompressed BMP files into compact JPGs that every app and website accepts.",
    [
      "BMP files are usually uncompressed, so the JPG is often a tiny fraction of the original size.",
      "Old screenshots and Paint drawings are common BMP sources; use 90%+ quality to keep edges crisp.",
      "If the bitmap has flat colours or text, PNG may give a cleaner result than JPG.",
    ],
  ),
  pair(
    "GIF",
    "jpeg",
    "JPG",
    "Convert GIF images to JPG for photo apps and upload forms that reject GIF. Batch convert with adjustable quality, privately in your browser.",
    "Save a GIF as a JPG still image for sites and apps that only accept photos.",
    [
      "Animated GIFs are converted as a single still frame.",
      "Transparent parts of a GIF are flattened onto white, since JPG has no transparency.",
      "GIF is limited to 256 colours, so converting to JPG can't add colour detail that was never there.",
    ],
  ),
  pair(
    "SVG",
    "png",
    "PNG",
    "Convert SVG vector graphics to PNG images with transparency kept. Small icons are rendered sharp at 1024 px. Free, private and in your browser.",
    "Rasterise SVG logos, icons and illustrations into PNGs for apps, documents and sites that don't take SVG.",
    [
      "SVGs smaller than 1024 px on the long edge are rendered at 1024 px, so icons come out crisp rather than tiny.",
      "Transparent backgrounds stay transparent in the PNG.",
      "Scripts and external images or fonts linked from the SVG aren't loaded, so use SVGs with embedded or outlined text for exact results.",
    ],
  ),
  pair(
    "SVG",
    "jpeg",
    "JPG",
    "Convert SVG files to JPG for email, slides and upload forms that only accept photos. Adjustable quality and batch export, all in your browser.",
    "Turn SVG graphics into JPG images that any app, phone or upload form can open.",
    [
      "JPG has no transparency, so transparent parts of the SVG are filled with white.",
      "Flat-colour graphics show JPG artefacts easily; use 95% quality or pick PNG instead.",
      "The SVG is rendered at its declared size, scaled up to at least 1024 px when smaller.",
    ],
  ),
  pair(
    "PNG",
    "ico",
    "ICO",
    "Convert PNG to ICO to make a favicon or Windows icon. Builds 16 to 256 px sizes in one file, with transparency. Free and in your browser.",
    "Make a multi-size favicon.ico or app icon from a PNG logo, without installing an icon editor.",
    [
      "One ICO holds several sizes (16, 24, 32, 48, 64, 128 and 256 px), so browsers and Windows pick the sharpest.",
      "Start from a square PNG of at least 256 × 256 px; sizes larger than the source are left out rather than upscaled.",
      "Non-square images are centred on a transparent square instead of being stretched.",
    ],
  ),
  pair(
    "JPG",
    "ico",
    "ICO",
    "Convert JPG images to ICO icons and favicons with sizes from 16 to 256 px in one file. Private, free and runs in your browser, no uploads.",
    "Turn a photo or logo JPG into an icon file for a website favicon, shortcut or Windows folder.",
    [
      "Crop the JPG to a square first for the best icon; otherwise it's centred with transparent margins.",
      "Photos lose detail at 16 and 32 px, so bold, simple images make the most readable icons.",
      "Each icon size is stored as a PNG inside the ICO, supported by Windows Vista and later and all modern browsers.",
    ],
  ),
  pair(
    "ICO",
    "png",
    "PNG",
    "Convert ICO icons and favicons to PNG with transparency kept. The largest size in the icon is extracted. Free, private and in your browser.",
    "Pull a PNG out of a favicon.ico or Windows icon file to reuse it in designs and documents.",
    [
      "An ICO can hold many sizes; the largest one, with the most colours, is the one converted.",
      "Both PNG-compressed and classic bitmap icons are read, including their transparency masks.",
      "To get a bigger image than the icon contains, run the result through the image upscaler.",
    ],
  ),
  pair(
    "JPG",
    "jpeg",
    "JPEG",
    "Convert .jpg files to .jpeg for upload forms and systems that insist on the .jpeg extension. Batch convert in your browser with no uploads.",
    "Get files ending in .jpeg when a website, app or workflow won't accept the .jpg extension.",
    [
      "JPG and JPEG are the same image format; only the file extension differs.",
      "The output is saved with a .jpeg extension. Switch the extension back to .jpg in the panel any time.",
      "Files are re-encoded, so use a high quality such as 95% to avoid adding new compression artefacts.",
    ],
    "jpeg",
  ),
  pair(
    "JPEG",
    "jpeg",
    "JPG",
    "Convert .jpeg files to .jpg for software and sites that expect the short extension. Adjustable quality, batch support and no uploads.",
    "Standardise a folder of .jpeg images to the more common .jpg extension in one batch.",
    [
      "The .jpg spelling dates from old Windows systems that allowed only three-letter extensions; both mean the same format.",
      "Batch-convert mixed .jpeg files so a whole folder uses one consistent extension.",
      "Re-encoding drops EXIF metadata such as GPS location, which is handy before sharing photos.",
    ],
    "jpg",
  ),
  pair(
    "JPG",
    "pdf",
    "PDF",
    "Convert JPG images to PDF in your browser. Each image becomes a page sized to fit. Free, private and no uploads, with batch support.",
    "Wrap photos, receipts and scans in a PDF that any device can open and print.",
    [
      "Each image becomes a one-page PDF sized to fit the picture.",
      "To combine several images into one document, convert them, then merge the PDFs with the PDF tools.",
      "Location metadata from phone photos is removed in the process.",
    ],
  ),
];

/**
 * The handful of pairs linked from the site footer. Every pair is still
 * linked from the Convert guide on / and on each format page, and listed in
 * the sitemap, so the footer stays short.
 */
const POPULAR_PAIR_SLUGS = [
  "heic-to-jpg",
  "webp-to-png",
  "webp-to-jpg",
  "png-to-jpg",
  "jpg-to-png",
  "png-to-webp",
  "jpg-to-webp",
  "avif-to-jpg",
  "avif-to-png",
  "svg-to-png",
  "png-to-ico",
  "jpg-to-pdf",
] as const;

export const POPULAR_PAIRS: ConvertPair[] = POPULAR_PAIR_SLUGS.map((s) => {
  const p = CONVERT_PAIRS.find((x) => x.slug === s);
  if (!p) throw new Error(`Unknown popular pair: ${s}`);
  return p;
});

export function pairBySlug(slug: string): ConvertPair | undefined {
  return CONVERT_PAIRS.find((p) => p.slug === slug);
}

export function pairPath(p: ConvertPair): string {
  return `/convert/${p.slug}`;
}
