import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { bundleOptions, BUNDLE_BASE_PRICE } from "@/lib/bundle-pricing";
import { SIZE_EXCHANGE } from "@/lib/brand";
import type { BundleGoal } from "@/components/BundleSelector";

const fmt = (n: number) => Math.round(n).toLocaleString("sr-RS");

/**
 * Sporedna ponuda niže na početnoj (vlasnik, 22. 12. 2026: „duo, trio… može da bude kao treća
 * ponuda, ne mora da bude udarno“; kupovina jednog para ide prva). Mirno, bez fotografije:
 * tri reda kao jelovnik, 1 par / EXIT DUO / EXIT TRIO, iz istog
 * pravila kao korpa i server. Red odmah pokreće ponudu: spušta kupca na modele, a model koji
 * otvori dobija taj paket već izabran, sa predloženim ostalim parovima. Bez ocena i recenzija.
 */
export function HomeOffer({
  goal,
  onPick,
}: {
  goal: BundleGoal | null;
  onPick: (goal: BundleGoal) => void;
}) {
  const rows = bundleOptions(BUNDLE_BASE_PRICE);
  return (
    <section className="exit-offer border-b border-border" aria-labelledby="offer-title">
      <div className="exit-offer-head">
        <h2 id="offer-title" className="text-2xl md:text-4xl leading-tight">
          Uzimaš više parova?
          <br />
          <span className="text-muted-foreground">Svaki sledeći je jeftiniji.</span>
        </h2>
      </div>
      <div className="exit-offer-body">
        <div className="exit-offer-rows" role="group" aria-label="Izaberi ponudu">
          {rows.map((r) => (
            <button
              key={r.key}
              type="button"
              className="exit-offer-pick"
              aria-pressed={goal === r.pairs}
              onClick={() => onPick(r.pairs as BundleGoal)}
            >
              <span className="exit-offer-name">
                {r.pairs === 1 ? "1 par" : `${r.name}, ${r.pairs} para`}
              </span>
              <span className="exit-offer-price">{fmt(r.total)} din</span>
              <span className="exit-offer-note">{`${fmt(r.perPair)} din po paru`}</span>
              <ArrowRight className="exit-offer-arrow" aria-hidden="true" />
            </button>
          ))}
        </div>
        <p className="exit-offer-terms">
          Modeli, boje i brojevi u paketu mogu biti različiti. Plaćaš kuriru kad paket stigne, a
          zamena broja je besplatna {SIZE_EXCHANGE.days} dana.{" "}
          <Link to="/moj-kroj" className="underline underline-offset-4 text-foreground">
            Ne znaš broj?
          </Link>
        </p>
      </div>
    </section>
  );
}
