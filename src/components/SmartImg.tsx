import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react";
import { imageSrcSet, type ImageWidth } from "@/lib/image-urls";

// Samo na preglednim verzijama (vite.config.ts): /img/... sa produkcije. Inače prazno.
const IMG_ORIGIN = (import.meta.env.VITE_IMG_ORIGIN as string | undefined) ?? "";
function previewOrigin(value: string | undefined): string | undefined {
  if (!IMG_ORIGIN || !value) return value;
  return value.replace(/(^|, )\/img\//g, `$1${IMG_ORIGIN}/img/`);
}

/**
 * Fotografija sa smanjenim kopijama (srcset) kad je iz skladišta, a običan <img> za sve ostalo
 * (/media, spoljne adrese). Ako kopija ne stigne, prelazi na original, pa se slika nikad ne
 * pokvari. Podrazumevano se učitava tek kad se približi ekranu (loading="lazy").
 */
export function SmartImg({
  src,
  widths,
  sizes,
  alt = "",
  loading = "lazy",
  decoding = "async",
  onError,
  ...rest
}: {
  src: string | null | undefined;
  widths: readonly ImageWidth[];
  sizes: string;
} & Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "srcSet" | "sizes">) {
  const ref = useRef<HTMLImageElement>(null);
  const [original, setOriginal] = useState(false);
  const srcSet = previewOrigin(original ? undefined : imageSrcSet(src, widths));
  src = previewOrigin(src ?? undefined);

  // Odmah učitana slika koja ne uspe pre nego što React preuzme stranu ne javi onError, pa je
  // proverimo pri prvom prikazu. (Lenje slike se učitavaju posle toga, i onError ih hvata.)
  useEffect(() => {
    const img = ref.current;
    if (loading === "eager" && srcSet && img?.complete && img.naturalWidth === 0) setOriginal(true);
    // Samo pri prvom prikazu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!src) return null;
  return (
    <img
      {...rest}
      ref={ref}
      src={src}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      alt={alt}
      loading={loading}
      decoding={decoding}
      onError={(e) => {
        if (srcSet) setOriginal(true);
        onError?.(e);
      }}
    />
  );
}
