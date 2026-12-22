import { Link } from "@tanstack/react-router";
import { bundleOptions, BUNDLE_BASE_PRICE } from "@/lib/bundle-pricing";
import { SIZE_EXCHANGE } from "@/lib/brand";
import type { BundleGoal } from "@/components/BundleSelector";

const fmt = (n: number) => `${Math.round(n).toLocaleString("sr-RS")} din`;

/**
 * Odmah ispod naslovne: 1 par, EXIT DUO i EXIT TRIO (isto pravilo kao korpa i server). Izbor
 * odmah pokreće ponudu (vlasnik, 22. 12. 2026): spušta kupca na modele, a model koji otvori
 * dobija taj paket već izabran, sa predloženim drugim i trećim parom. Bez ocena i recenzija
 * (vlasnik, 22. 12. 2026).
 */
export function HomeOffer({ goal, onPick }: { goal: BundleGoal | null; onPick: (goal: BundleGoal) => void }) {
  const rows = bundleOptions(BUNDLE_BASE_PRICE);
  return (
    <section className="exit-offer px-4 md:px-8 py-7 md:py-9 border-b border-border" aria-labelledby="offer-title">
      <div className="exit-offer-head">
        <h2 id="offer-title" className="text-lg md:text-xl">Jedan, dva ili tri para.</h2>
        <p className="text-sm text-muted-foreground">Izaberi ponudu, pa model. Modeli, boje i brojevi u paketu mogu biti različiti.</p>
      </div>
      <div className="exit-offer-rows" role="group" aria-label="Izaberi ponudu">
        {rows.map((r) => (
          <button
            key={r.key}
            type="button"
            className="exit-offer-pick"
            aria-pressed={goal === r.pairs}
            onClick={() => onPick(r.pairs as BundleGoal)}
          >
            <span className="exit-offer-name">{r.name}</span>
            <span className="exit-offer-price">{fmt(r.total)}</span>
            <span className="exit-offer-note">
              {r.pairs === 1 ? "besplatna dostava" : `${fmt(r.perPair)} po paru`}
            </span>
            <span className="exit-offer-go">{r.pairs === 1 ? "Izaberi model" : `Izaberi ${r.pairs} para`} →</span>
          </button>
        ))}
      </div>
      <ul className="exit-trust" aria-label="Kupovina">
        <li>Plaćaš kuriru kad paket stigne</li>
        <li>Besplatna dostava po Srbiji</li>
        <li>Zamena broja besplatna {SIZE_EXCHANGE.days} dana</li>
        <li>
          <Link to="/moj-kroj" className="underline underline-offset-4">Ne znaš broj? Izračunaj ga po visini i težini</Link>
        </li>
      </ul>
    </section>
  );
}
