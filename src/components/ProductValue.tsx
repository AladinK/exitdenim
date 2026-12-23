// Stranica proizvoda: šta kupac dobija za cenu modela (cenu prikazuje
// PricingDisplay, pakete AddToCart). Samo proverljive činjenice: cene iz kataloga, uslovi
// iz brand.ts, sastav i težina iz podataka modela, Levi's cene sa izvorom i datumom.
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { BRAND, MANUFACTURING } from "@/lib/brand";
import {
  LEVIS_CHECKED_LABEL,
  LEVIS_SEEN_RANGE,
  LEVIS_SOURCE,
  levisPricesFresh,
} from "@/lib/levis-comparison";
import { din, type SaleFields } from "@/lib/sale";
import { stretchPct, weightOz } from "@/lib/product-facts";

type ValueProduct = SaleFields & {
  category?: string | null;
  fabric?: string | null;
  weight?: string | null;
};

export function ValueBox({ product }: { product: ValueProduct }) {
  const jeans = product.category === "jeans";
  const stretch = stretchPct(product.fabric);
  const oz = weightOz(product.weight);
  const items: { text: ReactNode; note?: ReactNode }[] = [
    {
      text: (
        <>Specijalizovani smo za muške pantalone i šijemo ih u našoj radionici u Novom Pazaru.</>
      ),
      note: (
        <>
          EXIT od {BRAND.foundedYear}. {BRAND.legalName}: {MANUFACTURING.employees} radnika, oko{" "}
          {MANUFACTURING.averageMonthlyJeans.toLocaleString("sr-RS")} komada jeansa mesečno.
        </>
      ),
    },
  ];
  if (product.fabric) {
    items.push({
      text: <>Sastav: {product.fabric}.</>,
      note: stretch ? (
        <>
          {String(stretch).replace(".", ",")}% elastina: tkanina se blago rasteže kad sedite i
          čučnete.
        </>
      ) : undefined,
    });
  }
  if (oz) items.push({ text: jeans ? <>Teksas od {oz} oz.</> : <>Tkanina od {oz} oz.</> });
  if (jeans && levisPricesFresh()) {
    items.push({
      text: (
        <>
          Redovne cene Levi's muških farmerki: {din(LEVIS_SEEN_RANGE.min)} do{" "}
          {din(LEVIS_SEEN_RANGE.max)}.
        </>
      ),
      note: (
        <>
          Viđeno u prodavnici {LEVIS_SOURCE.name}, {LEVIS_CHECKED_LABEL}{" "}
          <Link to="/exit-ili-levis">Uporedite EXIT i Levi's</Link>
        </>
      ),
    });
  }

  // Cena po nošenju, kao primer sa jasnom pretpostavkom (ne obećanje trajanja).
  const wears = 3 * 52;
  items.push({
    text: (
      <>
        Primer: nošene 3 puta nedeljno tokom godine, to je oko{" "}
        {din(Math.round(Number(product.retail) / wears))} po nošenju.
      </>
    ),
    note: <>Računica je primer, ne obećanje koliko će trajati.</>,
  });

  return (
    <div className="exit-value">
      <ul>
        {items.map((item, i) => (
          <li key={i}>
            <Check aria-hidden />
            <span>
              {item.text}
              {item.note && <small>{item.note}</small>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
