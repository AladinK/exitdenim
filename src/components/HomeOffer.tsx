import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Star } from "lucide-react";
import { BUNDLE_BASE_PRICE, BUNDLE_BASE_TOTALS, BUNDLE_OFFERS } from "@/lib/bundle-pricing";
import { SIZE_EXCHANGE } from "@/lib/brand";

const fmt = (n: number) => `${Math.round(n).toLocaleString("sr-RS")} din`;

// Google profil radnje u Novom Pazaru (place_id sa Google mapa). Ocena i broj ocena su
// prepisani sa profila 22. 12. 2026; menjaju se ručno, kad se profil promeni. Bez recenzija
// u strukturiranim podacima: Google ne prikazuje ocene koje firma objavljuje sama o sebi.
const GOOGLE_PLACE_ID = "ChIJT5pIh64pVkcR8M6UY9lRg88";
export const GOOGLE_RATING = { rating: "5,0", count: 10, checked: "22. 12. 2026." } as const;
const GOOGLE_PROFILE = `https://www.google.com/maps/place/?q=place_id:${GOOGLE_PLACE_ID}`;

/**
 * Odmah ispod naslovne: ponuda za jedan, dva i tri para (isto pravilo kao korpa i server),
 * ocena kupaca sa Google-a i ono što kupac dobija, rečeno jednom.
 */
export function HomeOffer() {
  const rows = [
    { name: "1 par", total: BUNDLE_BASE_PRICE, note: "besplatna dostava" },
    { name: BUNDLE_OFFERS.duo.name, total: BUNDLE_BASE_TOTALS.duo, note: `2 para, ${fmt(BUNDLE_OFFERS.duo.saving)} manje` },
    { name: BUNDLE_OFFERS.trio.name, total: BUNDLE_BASE_TOTALS.trio, note: `3 para, ${fmt(BUNDLE_OFFERS.trio.saving)} manje`, best: true },
  ];
  return (
    <section className="exit-offer px-4 md:px-8 py-6 md:py-8 border-b border-border" aria-labelledby="offer-title">
      <div className="exit-offer-head">
        <h2 id="offer-title" className="text-lg md:text-xl">Uzmi dva ili tri para, isplati se.</h2>
        <p className="text-sm text-muted-foreground">Modeli, boje i brojevi mogu biti različiti. Cene važe za parove od {fmt(BUNDLE_BASE_PRICE)}.</p>
      </div>
      <ol className="exit-offer-rows">
        {rows.map((r) => (
          <li key={r.name} data-best={r.best ? "true" : undefined}>
            <span className="exit-offer-name">{r.name}</span>
            <strong className="exit-offer-price">{fmt(r.total)}</strong>
            <span className="exit-offer-note">{r.note}</span>
            {r.best && <span className="exit-offer-tag">Najbolja vrednost</span>}
          </li>
        ))}
      </ol>
      <ul className="exit-trust" aria-label="Zašto je kupovina sigurna">
        <li>
          <a href={GOOGLE_PROFILE} target="_blank" rel="noopener noreferrer" className="exit-trust-rating">
            <span className="exit-stars" aria-hidden="true">{Array.from({ length: 5 }, (_, i) => <Star key={i} />)}</span>
            <span><strong>{GOOGLE_RATING.rating}</strong> na Google-u · {GOOGLE_RATING.count} ocena kupaca</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </li>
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
