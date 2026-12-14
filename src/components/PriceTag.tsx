import { saleInfo, type SaleFields } from "@/lib/sale";

const amount = (n: number) => Math.round(n).toLocaleString("sr-RS");

/**
 * Cena modela: krupna, podebljana i odvojena od naziva. Kod stvarnog sniženja snižena cena je
 * crvena, a do nje precrtana prethodna cena (najniža u 30 dana pre sniženja, upisuje je baza).
 * Veličine: "card" (kartica u katalogu), "page" (stranica proizvoda), "bar" (traka i prozori).
 */
export function PriceTag({
  product,
  size = "card",
  className = "",
}: {
  product: SaleFields;
  size?: "card" | "page" | "bar";
  className?: string;
}) {
  const sale = saleInfo(product);
  const price = Number(product.retail) || 0;
  return (
    <div className={`exit-price exit-price-${size}${sale ? " is-sale" : ""} ${className}`.trim()}>
      <span className="exit-price-now">
        {sale && <span className="sr-only">Snižena cena: </span>}
        <span className="exit-price-amount">{amount(price)}</span>{" "}
        <span className="exit-price-currency">din</span>
      </span>
      {sale && (
        <span className="exit-price-was">
          <span className="sr-only">Prethodna cena: </span>
          <s>{amount(sale.reference)} din</s>
        </span>
      )}
    </div>
  );
}
