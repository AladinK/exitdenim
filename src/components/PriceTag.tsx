import { km, toKm, useShowKm } from "@/lib/km";
import { introInfo, saleInfo, type IntroFields } from "@/lib/sale";

const amount = (n: number) => Math.round(n).toLocaleString("sr-RS");

/**
 * Cena modela: krupna, podebljana i odvojena od naziva. Kod stvarnog sniženja snižena cena je
 * crvena, a do nje precrtana prethodna cena (najniža u 30 dana pre sniženja, upisuje je baza).
 * Kod uvodne cene novog modela do nje stoji redovna cena koja sledi, bez precrtavanja (to nije
 * prethodna cena). Veličine: "card" (kartica u katalogu), "page" (stranica proizvoda),
 * "bar" (traka i prozori). Na stranama za BiH (ShowKm) prvo ide KM, pa cena u dinarima.
 */
export function PriceTag({
  product,
  size = "card",
  className = "",
}: {
  product: IntroFields;
  size?: "card" | "page" | "bar";
  className?: string;
}) {
  const sale = saleInfo(product);
  const intro = sale ? null : introInfo(product);
  const price = Number(product.retail) || 0;
  const inKm = useShowKm();
  return (
    <div className={`exit-price exit-price-${size}${sale ? " is-sale" : ""} ${className}`.trim()}>
      <span className="exit-price-now">
        {sale && <span className="sr-only">Snižena cena: </span>}
        {intro && <span className="sr-only">Promotivna cena: </span>}
        <span className="exit-price-amount">{inKm ? toKm(price).toLocaleString("sr-RS") : amount(price)}</span>{" "}
        <span className="exit-price-currency">{inKm ? "KM" : "din"}</span>
      </span>
      {sale && (
        <span className="exit-price-was">
          <span className="sr-only">Prethodna cena: </span>
          <s>{inKm ? km(sale.reference) : `${amount(sale.reference)} din`}</s>
        </span>
      )}
      {intro && (
        <span className="exit-price-was exit-price-later">redovna {inKm ? km(intro.regular) : `${amount(intro.regular)} din`}</span>
      )}
      {inKm && <span className="exit-price-was">{amount(price)} din</span>}
    </div>
  );
}
