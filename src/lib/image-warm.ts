import {
  canResize,
  IMAGE_WIDTHS,
  publicImageUrl,
  resizedImageUrl,
  type ImageBucketCode,
} from "@/lib/image-urls";

/**
 * Posle otpremanja u adminu odmah zatraži sve smanjene kopije nove fotografije: prvi zahtev ih
 * napravi i sačuva, pa ih kupci dobijaju gotove. Ide u pozadini, po dve odjednom, i ne čeka se;
 * ako nešto ne uspe, kopija se napravi kasnije, pri prvoj poseti.
 */
export function warmImageVariants(path: string, bucket: ImageBucketCode): void {
  const src = publicImageUrl(path, bucket);
  if (typeof window === "undefined" || !canResize(src)) return;
  const queue = [...IMAGE_WIDTHS];
  const next = (): Promise<void> | undefined => {
    const width = queue.shift();
    if (!width) return undefined;
    return fetch(resizedImageUrl(src, width), { cache: "no-store" })
      .then((res) => res.body?.cancel())
      .catch(() => undefined)
      .then(() => next());
  };
  void next();
  void next();
}
