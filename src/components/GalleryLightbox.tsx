import { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

type Zoom = { x: number; y: number };
const ZOOM = 2.4;

const point = (e: { clientX: number; clientY: number; currentTarget: HTMLImageElement }): Zoom => {
  const r = e.currentTarget.getBoundingClientRect();
  const clamp = (v: number) => Math.max(0, Math.min(100, v));
  return {
    x: clamp(((e.clientX - r.left) / r.width) * 100),
    y: clamp(((e.clientY - r.top) / r.height) * 100),
  };
};

/**
 * Fotografije modela preko celog ekrana, uvek cele (bez sečenja, ma kog formata bile), u
 * punoj veličini originala. Dodir ili klik uvećava deo na koji pokazuje, a prst ili miš
 * pomera uvećanje; sledeći dodir vraća celu fotografiju. Strelice i prevlačenje menjaju
 * fotografiju, Escape zatvara.
 */
export function GalleryLightbox({
  images,
  alt,
  start,
  onClose,
}: {
  images: string[];
  alt: string;
  /** Fotografija od koje se otvara; null = zatvoreno. */
  start: number | null;
  onClose: (index: number) => void;
}) {
  const open = start != null;
  const [index, setIndex] = useState(start ?? 0);
  const [zoom, setZoom] = useState<Zoom | null>(null);
  const track = useRef<HTMLDivElement>(null);

  // Na otvaranju odmah (bez animacije) na izabranu fotografiju.
  useLayoutEffect(() => {
    if (start == null) return;
    setIndex(start);
    setZoom(null);
    const el = track.current;
    if (el) el.scrollLeft = el.clientWidth * start;
  }, [start]);

  // Radix montira sadržaj posle otvaranja: ponovi pomeranje kad se traka pojavi.
  useEffect(() => {
    if (start == null) return;
    const id = requestAnimationFrame(() => {
      const el = track.current;
      if (el) el.scrollLeft = el.clientWidth * start;
    });
    return () => cancelAnimationFrame(id);
  }, [start]);

  const go = (i: number) => {
    const n = Math.max(0, Math.min(images.length - 1, i));
    setZoom(null);
    setIndex(n);
    const el = track.current;
    if (el) el.scrollTo({ left: el.clientWidth * n, behavior: "smooth" });
  };

  const many = images.length > 1;

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose(index)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[100] bg-background" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-[101] flex flex-col bg-background outline-none"
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") go(index + 1);
            if (e.key === "ArrowLeft") go(index - 1);
          }}
        >
          <Dialog.Title className="sr-only">{alt}</Dialog.Title>
          <div className="flex h-14 shrink-0 items-center justify-between pl-5 pr-2">
            <span className="text-[12px] tabular-nums text-muted-foreground" aria-live="polite">
              {many ? `${index + 1} / ${images.length}` : ""}
            </span>
            <Dialog.Close
              className="flex h-11 w-11 items-center justify-center text-foreground hover:opacity-70"
              aria-label="Zatvori uvećane fotografije"
            >
              <X className="h-5 w-5" aria-hidden />
            </Dialog.Close>
          </div>

          <div
            ref={track}
            onScroll={(e) => {
              const el = e.currentTarget;
              const i = Math.round(el.scrollLeft / el.clientWidth);
              if (i !== index) {
                setIndex(i);
                setZoom(null);
              }
            }}
            className={`flex min-h-0 flex-1 snap-x snap-mandatory scrollbar-none ${zoom ? "overflow-x-hidden" : "overflow-x-auto"}`}
          >
            {images.map((src, i) => {
              const zoomed = zoom && i === index;
              return (
                // Slajd ne zavisi od veličine fotografije (ona je apsolutno u okviru), pa ga
                // Safari ne može raširiti preko ekrana.
                <div
                  key={src}
                  className="relative h-full min-w-0 shrink-0 grow-0 basis-full snap-center overflow-hidden"
                >
                  <div className="absolute inset-x-2 top-0 bottom-3">
                    <img
                      src={src}
                      alt={i === 0 ? alt : `${alt} — pogled ${i + 1}`}
                      loading={Math.abs(i - (start ?? 0)) <= 1 ? "eager" : "lazy"}
                      decoding="async"
                      draggable={false}
                      onClick={(e) => {
                        if (i !== index) return;
                        setZoom(zoom ? null : point(e));
                      }}
                      onPointerMove={(e) => {
                        if (zoomed) setZoom(point(e));
                      }}
                      style={
                        zoomed
                          ? {
                              transform: `scale(${ZOOM})`,
                              transformOrigin: `${zoom.x}% ${zoom.y}%`,
                              touchAction: "none",
                            }
                          : undefined
                      }
                      className={`absolute inset-0 h-full w-full select-none object-contain transition-transform duration-200 motion-reduce:transition-none ${zoomed ? "cursor-zoom-out" : "cursor-zoom-in"}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {many && (
            <>
              <button
                type="button"
                onClick={() => go(index - 1)}
                disabled={index === 0}
                aria-label="Prethodna fotografija"
                className="absolute left-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background/90 disabled:opacity-30 md:flex"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => go(index + 1)}
                disabled={index === images.length - 1}
                aria-label="Sledeća fotografija"
                className="absolute right-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background/90 disabled:opacity-30 md:flex"
              >
                <ChevronRight className="h-5 w-5" aria-hidden />
              </button>
            </>
          )}
          <p className="pb-[max(0.75rem,env(safe-area-inset-bottom))] text-center text-[11px] text-muted-foreground">
            {zoom
              ? "Pomerajte prst ili miš da vidite detalje. Dodir vraća celu fotografiju."
              : "Dodirnite fotografiju za uvećanje."}
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
