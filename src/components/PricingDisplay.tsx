// PricingDisplay: cena modela na stranici proizvoda. Prodajna cena je najjači tekst; uz nju
// ide samo ono što je stvarno (pricePromotion u lib/promotion-validator.ts):
// - sniženje: precrtana prethodna cena koju je upisala baza i ušteda u dinarima;
// - uvodna cena novog modela: datum do kog važi i redovna cena posle toga (nije precrtana,
//   jer nije prethodna cena);
// - inače samo cena.
import type { ReactNode } from "react";
import { PriceTag } from "@/components/PriceTag";
import { SavingsIndicator } from "@/components/SavingsIndicator";
import { km, useCameFromBosnia } from "@/lib/km";
import { pricePromotion } from "@/lib/promotion-validator";
import { din, type IntroFields } from "@/lib/sale";

export function PricingDisplay({ product, aside }: { product: IntroFields; aside?: ReactNode }) {
  const promo = pricePromotion(product);
  const fromBosnia = useCameFromBosnia();
  return (
    <div className="exit-price-block">
      <div className="flex items-end justify-between gap-6">
        <PriceTag product={product} size="page" />
        {aside}
      </div>
      {fromBosnia && (
        <p className="exit-sale-note">Oko {km(Number(product.retail))}, preračunato iz dinara.</p>
      )}
      {promo.kind === "sale" && (
        <>
          <SavingsIndicator chip amount={promo.sale.saved} note={`(−${promo.sale.pct}%)`} />
          <p className="exit-sale-note">
            Precrtana cena je najniža cena ovog modela u 30 dana pre sniženja.
          </p>
        </>
      )}
      {promo.kind === "intro" && (
        <>
          <SavingsIndicator
            chip
            amount={promo.intro.saved}
            label="Sada"
            note={`manje od redovne cene (−${promo.intro.pct}%)`}
          />
          {/* Jedini red koji kaže šta je ovo: vrsta ponude i rok (Zakon o trgovini, čl. 36).
              Bez njega procenat ne sme da stoji. */}
          <p className="exit-sale-note">
            Promotivna cena novog modela važi do {promo.intro.untilLabel} Posle toga redovna cena
            je {din(promo.intro.regular)}.
          </p>
        </>
      )}
    </div>
  );
}
