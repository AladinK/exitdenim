// Stalne javne adrese fotografija iz privatnog skladišta.
//
// Fotografije proizvoda i slike sajta su u privatnim bucket-ima. Umesto potpisanih
// linkova (menjaju se pri svakom učitavanju i ističu posle 7 dana) sajt ih služi sa
// sopstvene adrese /img/<p|s>/<putanja>. Tako ih pregledač, CDN, Google slike i
// deljeni linkovi pamte, a stranica ne čeka potpisivanje pri svakom prikazu.
//
//   /img/p/<putanja>  →  bucket product-images
//   /img/s/<putanja>  →  bucket site-assets

export const IMAGE_BUCKETS = { p: "product-images", s: "site-assets" } as const;
export type ImageBucketCode = keyof typeof IMAGE_BUCKETS;

const CONTENT_TYPES: Record<string, string> = {
  webp: "image/webp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  avif: "image/avif",
  gif: "image/gif",
};

/** Putanja u skladištu (ne pun URL i ne adresa sa sajta). */
export function isStoragePath(value: string | null | undefined): value is string {
  return !!value && !/^https?:\/\//i.test(value) && !value.startsWith("/");
}

/** Putanja u skladištu → adresa na sajtu. Pune adrese i /media/... ostaju iste. */
export function publicImageUrl(value: string, bucket: ImageBucketCode): string;
export function publicImageUrl(
  value: string | null | undefined,
  bucket: ImageBucketCode,
): string | null;
export function publicImageUrl(value: string | null | undefined, bucket: ImageBucketCode) {
  if (!value) return null;
  if (!isStoragePath(value)) return value;
  return `/img/${bucket}/${value.split("/").map(encodeURIComponent).join("/")}`;
}

/** Adresa sa sajta → apsolutni URL (za og:image, strukturisane podatke i sitemap). */
export function absoluteUrl(value: string | null | undefined, origin: string): string | null {
  if (!value) return null;
  if (/^https:\/\//i.test(value)) return value;
  if (!value.startsWith("/")) return null;
  return `${origin.replace(/\/+$/, "")}${value}`;
}

/**
 * Proverava deo adrese posle /img/ i vraća bucket, putanju i tip sadržaja.
 * Dozvoljene su samo slike (bez SVG-a i HTML-a) i putanje bez skokova u druge foldere.
 */
export function parseImageRequest(
  splat: string,
): { bucket: (typeof IMAGE_BUCKETS)[ImageBucketCode]; path: string; contentType: string } | null {
  const slash = splat.indexOf("/");
  if (slash < 1) return null;
  const code = splat.slice(0, slash);
  if (!(code in IMAGE_BUCKETS)) return null;
  let path: string;
  try {
    path = splat
      .slice(slash + 1)
      .split("/")
      .map((part) => decodeURIComponent(part))
      .join("/");
  } catch {
    return null;
  }
  if (!path || path.length > 400) return null;
  if (path.split("/").some((part) => !part || part === "." || part === "..")) return null;
  if (/[\\\u0000-\u001f\u007f]/.test(path)) return null;
  const ext = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
  const contentType = CONTENT_TYPES[ext];
  if (!contentType) return null;
  return { bucket: IMAGE_BUCKETS[code as ImageBucketCode], path, contentType };
}

// ---------------------------------------------------------------------------------------
// Smanjene kopije fotografija (naše, bez Vercel Image Optimization i njegovog mesečnog limita).
//
// /img/w<širina>/<p|s>/<putanja> vraća fotografiju iz skladišta smanjenu na tu širinu, u WebP-u.
// Prvi zahtev je napravi (sharp, src/lib/image-variants.server.ts) i sačuva u isti bucket kao
// _w/<širina>/<putanja>; svaki sledeći je samo čita, a posle toga je pamti CDN. Kopija se ne pravi
// ponovo ni posle nove objave sajta, i ništa se ne broji. Original na /img/p/... ostaje stalna
// adresa (za pretraživače, deljenje i uvećanje). /media su statični, već mali fajlovi i ostaju kakvi
// jesu. Admin posle otpremanja odmah zatraži sve širine (warmImageVariants), pa ih kupci dobijaju
// gotove.

/** Dozvoljene širine kopija. */
export const IMAGE_WIDTHS = [32, 96, 192, 384, 640, 828, 1080, 1440] as const;
export type ImageWidth = (typeof IMAGE_WIDTHS)[number];

/** Samo fotografije iz skladišta, i samo formati koje smemo da pretvorimo (GIF bi izgubio pokret). */
const RESIZABLE = /^\/img\/[ps]\/[^?#]+\.(webp|jpe?g|png|avif)$/i;

export function canResize(src: string | null | undefined): src is string {
  return !!src && RESIZABLE.test(src);
}

/** Adresa smanjene kopije (ili original, kad kopije nema). */
export function resizedImageUrl(src: string, width: ImageWidth): string {
  if (!canResize(src)) return src;
  return `/img/w${width}/${src.slice("/img/".length)}`;
}

/** srcset sa kopijama; undefined kad kopija nema (tada ide samo src). */
export function imageSrcSet(
  src: string | null | undefined,
  widths: readonly ImageWidth[],
): string | undefined {
  if (!canResize(src)) return undefined;
  return widths.map((w) => `${resizedImageUrl(src, w)} ${w}w`).join(", ");
}

/** Kvalitet WebP-a po širini: zamućena pozadina 50, sličice 70, sve ostalo 75. */
export function variantQuality(width: number): number {
  return width <= 32 ? 50 : width <= 192 ? 70 : 75;
}

/** Gde u istom bucket-u stoji kopija: _w/<širina>/<putanja>, uvek kao .webp. */
export function variantStoragePath(path: string, width: ImageWidth): string {
  return `_w/${width}/${path}${/\.webp$/i.test(path) ? "" : ".webp"}`;
}

/**
 * Deo adrese posle /img/ za kopiju (w828/p/products/a.webp) → širina i original.
 * null za nedozvoljenu širinu, loš original, GIF ili kopiju kopije.
 */
export function parseVariantRequest(
  splat: string,
): {
  width: ImageWidth;
  bucket: (typeof IMAGE_BUCKETS)[ImageBucketCode];
  path: string;
  contentType: string;
} | null {
  const m = /^w(\d{1,4})\/(.+)$/.exec(splat);
  if (!m) return null;
  const width = Number(m[1]);
  if (!(IMAGE_WIDTHS as readonly number[]).includes(width)) return null;
  const original = parseImageRequest(m[2]);
  if (!original || original.contentType === "image/gif" || original.path.startsWith("_w/"))
    return null;
  return { width: width as ImageWidth, ...original };
}

/** Glavna fotografija na strani modela: 828 telefoni (DPR 2), 1080 Android, 1440 iPhone i računar. */
export const GALLERY_WIDTHS: readonly ImageWidth[] = [828, 1080, 1440];
// Jedan piksel manje od širine ekrana: telefoni od 412 px (DPR 2,625 = 1081,5 px) inače zbog jednog i
// po piksela uzimaju kopiju od 1440 (122 KB umesto 52 KB).
export const GALLERY_SIZES = "(min-width: 1024px) 720px, calc(100vw - 1px)";
/** Kartice modela: dve kolone na telefonu, četiri na računaru. */
export const CARD_WIDTHS: readonly ImageWidth[] = [384, 640, 828];
export const CARD_SIZES = "(min-width: 768px) 25vw, calc(50vw - 24px)";
/** Sličice (korpa, kasa, preporuke). */
export const THUMB_WIDTHS: readonly ImageWidth[] = [96, 192, 384];
/** Velike fotografije sajta (kolekcije, radionica). */
export const WIDE_WIDTHS: readonly ImageWidth[] = [640, 828, 1080, 1440];
