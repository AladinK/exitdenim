// Pravi smanjenu kopiju fotografije (samo na serveru; sharp se ne sme naći u kodu pregledača).
//
// Kopija je WebP tražene širine, nikad šira od originala, okrenuta prema EXIF zapisu. Kad nema
// dobiti (original je već WebP koji nije širi od tražene širine, a nova kopija ne bi bila manja),
// vraća se original, pa se ništa ne pogoršava.

import { variantQuality } from "@/lib/image-urls";

type Sharp = typeof import("sharp").default;
let sharpPromise: Promise<Sharp> | null = null;

function loadSharp(): Promise<Sharp> {
  sharpPromise ??= import("sharp").then((mod) => {
    const sharp = mod.default;
    // Serverska funkcija: bez keša u memoriji i jedna nit po slici.
    sharp.cache(false);
    sharp.concurrency(1);
    return sharp;
  });
  return sharpPromise;
}

export async function makeVariant(
  input: ArrayBuffer | Uint8Array,
  width: number,
  inputType: string,
): Promise<{ bytes: Uint8Array; contentType: string; width: number | null }> {
  const sharp = await loadSharp();
  const source = Buffer.from(input instanceof Uint8Array ? input : new Uint8Array(input));
  const meta = await sharp(source, { failOn: "none" }).metadata();
  // Širina kakvu kupac vidi (EXIF orijentacija 5–8 okreće sliku za 90°).
  const shownWidth = (meta.orientation ?? 1) >= 5 ? meta.height : meta.width;
  const out = await sharp(source, { failOn: "none", limitInputPixels: 40_000_000 })
    .rotate()
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: variantQuality(width), effort: 4 })
    .toBuffer({ resolveWithObject: true });
  const noDownscale = (shownWidth ?? 0) <= width;
  if (inputType === "image/webp" && noDownscale && out.data.length >= source.length) {
    return { bytes: new Uint8Array(source), contentType: inputType, width: shownWidth ?? null };
  }
  return { bytes: new Uint8Array(out.data), contentType: "image/webp", width: out.info.width };
}
