import { test, expect } from "@playwright/test";
import sharp from "sharp";
import { gotoApp, selectTab } from "./helpers";

/**
 * The AI-label tool end to end: a JPEG carrying a C2PA manifest (APP11), an
 * IPTC "trainedAlgorithmicMedia" XMP tag and a generator name in EXIF goes in;
 * the download must carry none of them and decode to the same pixels.
 */

const XMP_AI =
  '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">' +
  '<rdf:Description xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/" ' +
  'Iptc4xmpExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"/>' +
  "</rdf:RDF></x:xmpmeta>";

async function labelledJpeg(): Promise<Buffer> {
  const src = await sharp({
    create: {
      width: 64,
      height: 48,
      channels: 3,
      background: { r: 30, g: 120, b: 200 },
    },
  })
    .jpeg({ quality: 90 })
    .withExif({ IFD0: { Software: "Midjourney v6.1" } })
    .withXmp(XMP_AI)
    .toBuffer();
  const jumbf = Buffer.concat([
    Buffer.from([0, 0, 0, 32]),
    Buffer.from("jumbjumdc2pa c2pa.ai_generated"),
  ]);
  const payload = Buffer.concat([Buffer.from("JP"), jumbf]);
  const len = payload.length + 2;
  const app11 = Buffer.concat([
    Buffer.from([0xff, 0xeb, len >> 8, len & 0xff]),
    payload,
  ]);
  return Buffer.concat([src.subarray(0, 2), app11, src.subarray(2)]);
}

test("ailabel: strips C2PA, IPTC/XMP and generator EXIF losslessly", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const input = await labelledJpeg();
  await gotoApp(page);
  await selectTab(page, "ailabel");
  await page.locator("#fileInput").setInputFiles({
    name: "midjourney.jpg",
    mimeType: "image/jpeg",
    buffer: input,
  });
  await expect(page.locator("#run")).toBeEnabled({ timeout: 30_000 });
  await page.locator("#run").click();

  const card = page.locator(".card .delta.good");
  await expect(card).toContainText(/removed C2PA · XMP · EXIF/, {
    timeout: 30_000,
  });
  await expect(card).toContainText("Midjourney");
  await expect(card).toContainText("pixels unchanged");

  const link = page.locator('a.dl[download$="_clean.jpg"]').first();
  await expect(link).toBeVisible();
  const href = await link.getAttribute("href");
  const bytes = await page.evaluate(async (url) => {
    const b = await (await fetch(url as string)).arrayBuffer();
    return Array.from(new Uint8Array(b));
  }, href);
  const out = Buffer.from(bytes);
  for (const needle of [
    "c2pa",
    "jumb",
    "trainedAlgorithmicMedia",
    "Midjourney",
    "ns.adobe.com/xap",
  ]) {
    expect(out.includes(needle), `output still contains ${needle}`).toBe(false);
  }
  const [a, b] = await Promise.all([
    sharp(input).raw().toBuffer(),
    sharp(out).raw().toBuffer(),
  ]);
  expect(b.equals(a)).toBe(true);
});
