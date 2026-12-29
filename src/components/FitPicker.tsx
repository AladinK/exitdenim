import { useEffect, useRef } from "react";
import { Check } from "lucide-react";
import { FitSilhouette } from "@/components/FitSilhouette";
import { SmartImg } from "@/components/SmartImg";
import { fitName } from "@/lib/fit-names";
import { fitPhoto } from "@/lib/fit-photos";
import { CARD_WIDTHS } from "@/lib/image-urls";
import { COMFORT_FIRST } from "@/lib/merchandising";
import type { ProductWithStock } from "@/lib/products.functions";

/** Po čemu se kroj razlikuje od ostalih, u jednom pogledu (vlasnik, 29. 12. 2026). */
export const FIT_NOTE: Record<string, string> = {
  "Regular Slim": "Sužava se od kolena ka dnu",
  Relaxed: "Opušteniji i širi, ravan do dna",
  Bootcut: "Širi se od kolena",
  Cropped: "Nogavica do članka",
  Slim: "Uz nogu celom dužinom",
};

type Tile = { fit: string; model: ProductWithStock; count: number };

/** Krojevi koji imaju farmerke, komotniji prvi; `model` je najprodavaniji (rezerva za sliku). */
export function fitTiles(products: readonly ProductWithStock[]): Tile[] {
  return COMFORT_FIRST.flatMap((fit) => {
    const own = products.filter((p) => p.category === "jeans" && p.fit === fit && p.image_url);
    if (!own.length) return [];
    const model = [...own].sort((a, b) => (a.bestseller || 99) - (b.bestseller || 99))[0];
    return [{ fit, model, count: own.length }];
  });
}

/** Izbor kroja slikom: fotografija, crtež nogavice i razlika u nekoliko reči. */
export function FitPicker({
  products,
  value,
  onPick,
}: {
  products: readonly ProductWithStock[];
  value: string | null;
  onPick: (fit: string | null) => void;
}) {
  const tiles = fitTiles(products);
  // Na telefonu pločice idu u stranu: izabrani kroj uvek dolazi na sredinu, bez pomeranja strane.
  const row = useRef<HTMLDivElement>(null);
  const placed = useRef(false);
  useEffect(() => {
    const box = row.current;
    const tile = box?.querySelector<HTMLElement>('[aria-pressed="true"]');
    const smooth = placed.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    placed.current = true;
    if (!box || !tile || box.scrollWidth <= box.clientWidth) return;
    box.scrollTo({
      left: tile.offsetLeft - (box.clientWidth - tile.offsetWidth) / 2,
      behavior: smooth ? "smooth" : "instant",
    });
  }, [value]);
  if (tiles.length < 2) return null;
  return (
    <div ref={row} className="exit-fit-picker" role="group" aria-label="Izaberite kroj farmerki">
      {tiles.map(({ fit, model, count }) => {
        const active = value === fit;
        const photo = fitPhoto(fit);
        return (
          <button
            key={fit}
            type="button"
            className="exit-fit-tile"
            aria-pressed={active}
            aria-label={`${fitName(fit)}: ${FIT_NOTE[fit]}. ${count} ${count === 1 ? "model" : "modela"}`}
            onClick={() => onPick(active ? null : fit)}
          >
            <span className="exit-fit-photo">
              {photo ? (
                <img
                  {...photo}
                  sizes="(min-width: 1024px) 230px, 40vw"
                  width={800}
                  height={1000}
                  alt=""
                  decoding="async"
                />
              ) : (
                <SmartImg
                  src={model.image_url}
                  widths={CARD_WIDTHS}
                  sizes="(min-width: 1024px) 230px, 40vw"
                  alt=""
                  loading="eager"
                />
              )}
              {active && <Check className="exit-fit-check" aria-hidden="true" />}
            </span>
            <span className="exit-fit-text">
              <span>
                <b>{fitName(fit)}</b>
                <small>{FIT_NOTE[fit]}</small>
              </span>
              <FitSilhouette fit={fit} className="exit-fit-shape" />
            </span>
          </button>
        );
      })}
    </div>
  );
}
