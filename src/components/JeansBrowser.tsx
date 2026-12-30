import { useEffect, useState, type CSSProperties } from "react";
import { BuyCard } from "@/components/BuyCard";
import { FIT_NOTE, FitPicker, fitTiles } from "@/components/FitPicker";
import { useMySizes } from "@/hooks/useMySizes";
import { keep, recall } from "@/lib/catalog-memory";
import { fitName } from "@/lib/fit-names";
import type { ProductWithStock } from "@/lib/products.functions";
import { SHADES, shadeOf } from "@/lib/shades";
import { rememberSize } from "@/lib/shopper-context";

type Choice = {
  fit: string | null;
  size: string | null;
  shade: string | null;
  /** „Moj broj“: svaki model u broju po merama kupca. Izabran broj u redu brojeva ga isključuje. */
  mine: boolean;
};
const EMPTY: Choice = { fit: null, size: null, shade: null, mine: false };
const GRID =
  "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3 md:gap-x-5 gap-y-8 md:gap-y-12";
const models = (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? "model" : "modela"}`;
const hasSize = (p: ProductWithStock, size: string) => (p.stock?.[size] ?? 0) > 0;

/**
 * Strana farmerki (vlasnik, 29. 12. 2026): kroj se bira slikom, pa broj i boja; dok kroj nije
 * izabran, svaki kroj je zaseban deo liste. Izbor koji ne bi dao nijedan model se ne nudi.
 */
export function JeansBrowser({ items }: { items: ProductWithStock[] }) {
  // „Nazad“ sa modela vraća isti izbor.
  const [choice, setChoice] = useState<Choice>(() => recall<Choice>() ?? EMPTY);
  useEffect(() => keep(choice), [choice]);
  const set = (part: Partial<Choice>) => setChoice((c) => ({ ...c, ...part }));
  const my = useMySizes(items);

  const match = (p: ProductWithStock, c: Choice) =>
    (!c.fit || p.fit === c.fit) &&
    (!c.size || hasSize(p, c.size)) &&
    (!c.shade || shadeOf(p.color)?.key === c.shade);
  const count = (part: Partial<Choice>) =>
    items.filter((p) => match(p, { ...choice, ...part })).length;
  const shown = items.filter((p) => match(p, choice));
  const sizes = [...new Set(items.flatMap((p) => Object.keys(p.stock ?? {})))].sort(
    (a, b) => Number(a) - Number(b),
  );
  const shades = SHADES.filter((s) => items.some((p) => shadeOf(p.color)?.key === s.key));
  const active = choice.fit || choice.size || choice.shade;
  const groups = fitTiles(items)
    .map(({ fit }) => ({ fit, list: shown.filter((p) => p.fit === fit) }))
    .filter((g) => g.list.length > 0);

  // Novi izbor kroja zadržava broj i boju samo ako u tom kroju postoje.
  const pickFit = (fit: string | null) =>
    setChoice((c) => {
      const next = { ...c, fit };
      if (items.some((p) => match(p, next))) return next;
      const bySize = { ...next, shade: null };
      return items.some((p) => match(p, bySize)) ? bySize : { ...EMPTY, mine: c.mine, fit };
    });

  let order = 0;
  return (
    <>
      <FitPicker products={items} value={choice.fit} onPick={pickFit} />
      <div className="exit-quick-filters">
        <div role="group" aria-label="Broj">
          <span className="exit-quick-label exit-quick-mine">
            Broj
            {my.available && (
              <button
                type="button"
                aria-pressed={choice.mine}
                title="Po tvojim merama, za svaki model posebno"
                onClick={() => set({ mine: !choice.mine, size: null })}
              >
                Moj broj
              </button>
            )}
          </span>
          <div className="exit-quick-sizes">
            {sizes.map((s) => (
              <button
                key={s}
                type="button"
                className="exit-quick-size"
                aria-pressed={choice.size === s}
                disabled={choice.size !== s && count({ size: s }) === 0}
                onClick={() => {
                  if (choice.size !== s) rememberSize(s);
                  set({ size: choice.size === s ? null : s, mine: false });
                }}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        {shades.length > 1 && (
          <div role="group" aria-label="Boja">
            <span className="exit-quick-label">
              Boja{choice.shade && `: ${SHADES.find((s) => s.key === choice.shade)?.label}`}
            </span>
            <div className="exit-quick-row">
              {shades.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  className="exit-shade exit-quick-shade"
                  style={{ "--shade": s.swatch } as CSSProperties}
                  title={s.label}
                  aria-label={s.label}
                  aria-pressed={choice.shade === s.key}
                  disabled={choice.shade !== s.key && count({ shade: s.key }) === 0}
                  onClick={() => set({ shade: choice.shade === s.key ? null : s.key })}
                />
              ))}
            </div>
          </div>
        )}
      </div>
      <p className="exit-quick-status" aria-live="polite">
        <span>{models(shown.length)}</span>
        {active && (
          <button type="button" onClick={() => setChoice(EMPTY)}>
            Prikaži sve krojeve
          </button>
        )}
      </p>
      {groups.map(({ fit, list }) => (
        <section
          key={fit}
          className="exit-fit-group"
          aria-labelledby={`kroj-${fit.replace(" ", "-")}`}
        >
          <div className="exit-fit-group-head">
            <h2 id={`kroj-${fit.replace(" ", "-")}`}>{fitName(fit)}</h2>
            <p>{FIT_NOTE[fit]}</p>
          </div>
          <div className={GRID}>
            {list.map((p) => (
              <BuyCard
                key={p.id}
                product={p}
                size={choice.mine ? my.of(p) : choice.size}
                advice={my.forProduct(p)}
                source="farmerke"
                first={choice.fit ? order++ : undefined}
              />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
