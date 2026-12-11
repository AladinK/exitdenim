import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { makeVariant } from "./image-variants.server";

/** Probna fotografija 1440 × 1800 (4:5), sa šarom da WebP ima šta da sabije. */
async function photo(width = 1440, height = 1800, format: "webp" | "jpeg" = "webp") {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <defs><linearGradient id="g" x2="1" y2="1"><stop offset="0" stop-color="#2b4a6f"/><stop offset="1" stop-color="#d9d2c3"/></linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#g)"/><circle cx="50%" cy="40%" r="30%" fill="#111" opacity=".5"/></svg>`;
  const img = sharp(Buffer.from(svg));
  return format === "webp"
    ? img.webp({ quality: 90 }).toBuffer()
    : img.jpeg({ quality: 90 }).toBuffer();
}

describe("smanjena kopija (sharp)", () => {
  it("pravi WebP tražene širine i čuva razmeru", async () => {
    const out = await makeVariant(await photo(), 384, "image/webp");
    const meta = await sharp(Buffer.from(out.bytes)).metadata();
    expect(out.contentType).toBe("image/webp");
    expect(meta.format).toBe("webp");
    expect(meta.width).toBe(384);
    expect(meta.height).toBe(480);
  });

  it("JPEG pretvara u WebP", async () => {
    const out = await makeVariant(await photo(1200, 1500, "jpeg"), 828, "image/jpeg");
    expect(out.contentType).toBe("image/webp");
    expect((await sharp(Buffer.from(out.bytes)).metadata()).width).toBe(828);
  });

  it("ne uvećava: uža fotografija ostaje svoje širine", async () => {
    const small = await photo(600, 750);
    const out = await makeVariant(small, 1440, "image/webp");
    expect((await sharp(Buffer.from(out.bytes)).metadata()).width).toBe(600);
    expect(out.bytes.length).toBeLessThanOrEqual(small.length);
  });
});
