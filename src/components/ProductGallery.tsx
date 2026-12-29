import { fitName } from "@/lib/fit-names";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand } from "lucide-react";
import { GalleryLightbox } from "@/components/GalleryLightbox";
import { SmartImg } from "@/components/SmartImg";
import { ProductBadge } from "@/components/ProductBadge";
import { cardImage } from "@/lib/model-morph";
import type { Badge } from "@/lib/sale";
import { GALLERY_SIZES, GALLERY_WIDTHS, resizedImageUrl } from "@/lib/image-urls";

// Galerija na strani modela (vlasnik, 7. 12. 2026: „perfektan prikaz bez obzira na dimenziju
// slike“). Okvir je uvek 4:5, ali se fotografija nikad ne seče: prikazuje se cela, a prazan
// deo okvira (kad fotografija nije 4:5) popunjava ista fotografija, jako zamućena, pa se ne
// vide trake. Na računaru je okvir visok najviše koliko ekran, sa trakom sličica levo; na
// telefonu se prevlači (redni broj je u uglu, sličica nema, da cena i izbor broja dođu više). Dodir otvara fotografije preko celog ekrana.

/** Fotografija galerije: smanjene kopije, a original ako kopija ne stigne (SmartImg). */
function GalleryImg({
  priority = false,
  ...rest
}: { priority?: boolean } & Omit<Parameters<typeof SmartImg>[0], "loading" | "fetchPriority">) {
  return (
    <SmartImg
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      draggable={false}
      {...rest}
    />
  );
}

/** Pomera traku sličica (ona je offsetParent sličica) da se izabrana vidi, bez pomeranja strane. */
function keepInView(container: HTMLElement | null, index: number) {
  const el = container?.querySelector<HTMLElement>(`[data-thumb="${index}"]`);
  if (!container || !el) return;
  if (container.scrollWidth > container.clientWidth) {
    const left = el.offsetLeft;
    if (left < container.scrollLeft) container.scrollTo({ left: left - 8, behavior: "smooth" });
    else if (left + el.offsetWidth > container.scrollLeft + container.clientWidth)
      container.scrollTo({
        left: left + el.offsetWidth - container.clientWidth + 8,
        behavior: "smooth",
      });
  }
  if (container.scrollHeight > container.clientHeight) {
    const top = el.offsetTop;
    if (top < container.scrollTop) container.scrollTo({ top: top - 8, behavior: "smooth" });
    else if (top + el.offsetHeight > container.scrollTop + container.clientHeight)
      container.scrollTo({
        top: top + el.offsetHeight - container.clientHeight + 8,
        behavior: "smooth",
      });
  }
}

function Thumbs({
  images,
  active,
  onPick,
  vertical,
}: {
  images: string[];
  active: number;
  onPick: (i: number) => void;
  vertical?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => keepInView(ref.current, active), [active]);
  return (
    <div
      ref={ref}
      role="group"
      aria-label="Fotografije modela"
      className={
        vertical
          ? "relative hidden w-[72px] shrink-0 flex-col gap-2 overflow-y-auto scrollbar-none lg:flex lg:max-h-[calc(100svh_-_11rem)]"
          : "relative mt-2 hidden gap-2 overflow-x-auto scrollbar-none md:flex lg:hidden"
      }
    >
      {images.map((src, i) => (
        <button
          key={src}
          type="button"
          data-thumb={i}
          onClick={() => onPick(i)}
          aria-label={`Prikaži fotografiju ${i + 1}`}
          aria-current={i === active ? "true" : undefined}
          className={`relative block shrink-0 appearance-none overflow-hidden border-2 bg-secondary p-0 transition-opacity ${
            vertical ? "h-[90px] w-full" : "h-[70px] w-14 md:h-20 md:w-16"
          } ${i === active ? "border-primary" : "border-transparent opacity-70 hover:opacity-100"}`}
        >
          <GalleryImg
            src={src}
            widths={[96, 192]}
            sizes="72px"
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
        </button>
      ))}
    </div>
  );
}

export function Gallery({
  images,
  alt,
  sku,
  slug,
  fit,
  badge,
  caption,
}: {
  images: string[];
  alt: string;
  sku: string;
  slug: string;
  fit: string;
  /** Znak u gornjem desnom uglu (isti kao na kartici u katalogu). */
  badge?: Badge;
  /** Natpis ispod fotografija (npr. visina modela). */
  caption?: string | null;
}) {
  const [active, setActive] = useState(0);
  const [zoomFrom, setZoomFrom] = useState<number | null>(null);
  // Fotografija sa kartice, već učitana: stoji u okviru dok velika ne stigne.
  const [early] = useState(() => cardImage(slug));
  const track = useRef<HTMLDivElement>(null);
  const many = images.length > 1;
  const frame = useCallback(() => track.current?.getBoundingClientRect(), []);
  const loaded = useCallback(
    (i: number) => track.current?.children[i]?.querySelector<HTMLImageElement>("img[srcset]")?.currentSrc || undefined,
    [],
  );

  const go = useCallback(
    (i: number, smooth = true) => {
      const n = Math.max(0, Math.min(images.length - 1, i));
      setActive(n);
      const el = track.current;
      if (el) el.scrollTo({ left: el.clientWidth * n, behavior: smooth ? "smooth" : "auto" });
    },
    [images.length],
  );

  if (!images.length) {
    return (
      <div className="aspect-[4/5] bg-secondary relative flex items-center justify-center text-xs uppercase tracking-[0.22em] text-muted-foreground">
        {sku}
      </div>
    );
  }

  return (
    <div className="exit-product-gallery">
      <div className="lg:flex lg:items-start lg:gap-3">
        {many && <Thumbs images={images} active={active} onPick={(i) => go(i)} vertical />}

        <div data-model-photo={slug} className="relative min-w-0 lg:max-w-[calc((100svh_-_11rem)_*_0.8)] lg:flex-1">
          <div
            ref={track}
            data-gallery-track
            onScroll={(e) => {
              const el = e.currentTarget;
              setActive(Math.round(el.scrollLeft / el.clientWidth));
            }}
            className="flex w-full overflow-x-auto snap-x snap-mandatory scrollbar-none bg-secondary"
          >
            {images.map((src, i) => (
              // Slajd i okvir su div-ovi, a fotografije su apsolutno postavljene: ništa u
              // slajdu ne utiče na njegovu širinu. Safari na iPhone-u je ranije, zbog prirodne
              // širine fotografije, širio slajd preko ekrana (slika uvećana i pomerena udesno).
              <div key={src} className="relative min-w-0 shrink-0 grow-0 basis-full snap-center">
                <div className="relative w-full overflow-hidden pt-[125%]">
                  {/* Podloga: ista fotografija, sitna i zamućena, popunjava okvir oko cele fotografije. */}
                  <img
                    src={resizedImageUrl(src, 32)}
                    alt=""
                    aria-hidden
                    loading={i === 0 ? "eager" : "lazy"}
                    decoding="async"
                    draggable={false}
                    className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover opacity-80 blur-2xl"
                  />
                  {i === 0 && early && (
                    <img
                      src={early}
                      alt=""
                      aria-hidden
                      loading="eager"
                      decoding="sync"
                      draggable={false}
                      className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                    />
                  )}
                  <GalleryImg
                    src={src}
                    widths={GALLERY_WIDTHS}
                    sizes={GALLERY_SIZES}
                    priority={i === 0}
                    alt={i === 0 ? alt : `${alt} — pogled ${i + 1}`}
                    width={1440}
                    height={1800}
                    className="absolute inset-0 h-full w-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => setZoomFrom(i)}
                    aria-label={`Uvećaj fotografiju ${i + 1}${many ? ` od ${images.length}` : ""}`}
                    className="absolute inset-0 h-full w-full cursor-zoom-in appearance-none bg-transparent"
                  />
                </div>
              </div>
            ))}
          </div>

          <span className="pointer-events-none absolute left-3 top-3 bg-background text-foreground px-2 py-1 text-[11px] font-medium">
            {fitName(fit)}
          </span>
          {badge && <ProductBadge badge={badge} className="exit-gallery-badge" />}
          <button
            type="button"
            onClick={() => setZoomFrom(active)}
            aria-label="Prikaži fotografije preko celog ekrana"
            className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center bg-background/90 text-foreground hover:bg-background"
          >
            <Expand className="h-4 w-4" aria-hidden />
          </button>
          {many && (
            <>
              <span className="pointer-events-none absolute right-3 bottom-3 bg-background/90 px-2 py-1 text-[10px] tabular-nums">
                {active + 1} / {images.length}
              </span>
              <button
                type="button"
                onClick={() => go(active - 1)}
                disabled={active === 0}
                aria-label="Prethodna fotografija"
                className="absolute left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm transition-opacity hover:bg-background disabled:opacity-0 lg:flex"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => go(active + 1)}
                disabled={active === images.length - 1}
                aria-label="Sledeća fotografija"
                className="absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm transition-opacity hover:bg-background disabled:opacity-0 lg:flex"
              >
                <ChevronRight className="h-5 w-5" aria-hidden />
              </button>
            </>
          )}
        </div>
      </div>

      {many && <Thumbs images={images} active={active} onPick={(i) => go(i)} />}
      {caption && (
        <p
          className={`mt-2 px-5 md:px-0 text-[12px] text-muted-foreground ${many ? "lg:pl-[84px]" : ""}`}
        >
          {caption}
        </p>
      )}

      <GalleryLightbox
        images={images}
        alt={alt}
        start={zoomFrom}
        from={frame}
        loaded={loaded}
        onClose={(i) => {
          setZoomFrom(null);
          go(i, false);
        }}
      />
    </div>
  );
}
