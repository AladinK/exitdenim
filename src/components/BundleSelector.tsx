// BundleSelector: tri ponude na stranici proizvoda, sa cenama iz istog obračuna kao korpa i
// server (lib/bundle-pricing.ts): 1 par, EXIT DUO (preporučen, vizuelno izdvojen) i EXIT TRIO
// (najbolja vrednost po komadu). Izbor ne stavlja ništa u korpu mimo kupca: uz DUO ili TRIO
// glavno dugme dodaje ovaj par i vodi na izbor ostalih; jedan par ostaje na jedan dodir.
import { useId } from "react";
import { SavingsIndicator } from "@/components/SavingsIndicator";
import { bundleOptions, type BundleOption } from "@/lib/bundle-pricing";
import { din } from "@/lib/sale";

export type BundleGoal = 1 | 2 | 3;

const DETAIL: Record<BundleOption["key"], (o: BundleOption) => string> = {
  single: () => "",
  duo: (o) => `2 para po izboru · drugi par ${din(o.step)}`,
  trio: (o) => `3 para po izboru · ${din(o.perPair)} po paru`,
};

export function BundleSelector({
  price,
  value,
  onChange,
}: {
  price: number;
  value: BundleGoal;
  onChange: (goal: BundleGoal) => void;
}) {
  const name = useId();
  const options = bundleOptions(price);
  if (!options.some((o) => o.saving > 0)) return null;
  return (
    <fieldset className="exit-bundles">
      <legend className="exit-bundles-title">Više pari, niža cena po paru</legend>
      <div className="exit-bundles-list">
        {options.map((o) => {
          const checked = value === o.pairs;
          const detail = DETAIL[o.key](o);
          return (
            <label
              key={o.key}
              className="exit-bundle"
              data-kind={o.key}
              data-checked={checked || undefined}
            >
              <input
                type="radio"
                name={name}
                className="exit-bundle-radio"
                checked={checked}
                onChange={() => onChange(o.pairs as BundleGoal)}
              />
              <span className="exit-bundle-body">
                <span className="exit-bundle-head">
                  <span className="exit-bundle-name">{o.name}</span>
                  {o.key === "duo" && <span className="exit-bundle-tag">Preporučeno</span>}
                </span>
                {detail && <span className="exit-bundle-detail">{detail}</span>}
                {o.saving > 0 && (
                  <span className="exit-bundle-save">
                    <SavingsIndicator amount={o.saving} />
                    {o.key === "trio" && (
                      <span className="exit-bundle-best">Najbolja vrednost po komadu</span>
                    )}
                  </span>
                )}
              </span>
              <span className="exit-bundle-price">{din(o.total)}</span>
            </label>
          );
        })}
      </div>
      <p className="exit-bundles-note">
        Modele, boje, krojeve i brojeve kombinujete slobodno. Cena paketa se obračunava sama u
        korpi, bez koda.
      </p>
    </fieldset>
  );
}
