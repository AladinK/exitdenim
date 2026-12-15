// Stranica proizvoda, ispod naziva: cena, ponuda za 2 komada, sigurnost kupovine i šta kupac
// dobija za tu cenu. Samo proverljive činjenice: cene iz kataloga, popust iz discounts.ts,
// uslovi iz brand.ts, sastav i težina iz podataka modela, Levi's cene sa izvorom i datumom.
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Banknote, Check, RefreshCw, Truck } from "lucide-react";
import { PriceTag } from "@/components/PriceTag";
import { BRAND, MANUFACTURING, SIZE_EXCHANGE } from "@/lib/brand";
import {
  LEVIS_CHECKED_LABEL,
  LEVIS_SEEN_RANGE,
  LEVIS_SOURCE,
  levisPricesFresh,
} from "@/lib/levis-comparison";
import { bundleExample, din, saleInfo, type SaleFields } from "@/lib/sale";
import { stretchPct, weightOz } from "@/lib/product-facts";

export function ProductPriceBlock({ product, aside }: { product: SaleFields; aside?: ReactNode }) {
  const sale = saleInfo(product);
  return (
    <div className="exit-price-block">
      <div className="flex items-end justify-between gap-6">
        <PriceTag product={product} size="page" />
        {aside}
      </div>
      {sale && (
        <p className="exit-sale-note">
          Sniženo {sale.pct}%, uštedite {din(sale.saved)}. Precrtana cena je najniža cena ovog
          modela u 30 dana pre sniženja.
        </p>
      )}
    </div>
  );
}

export function BundleLine({ price }: { price: number }) {
  const offer = bundleExample(price);
  if (!offer.saved) return null;
  return (
    <div className="exit-bundle-line">
      <span className="exit-badge">−{offer.pct}%</span>
      <div>
        <p>
          {offer.qty} komada ovog modela: <strong>{din(offer.total)}</strong> umesto{" "}
          {din(offer.subtotal)}.
        </p>
        <p>Popust važi za celu porudžbinu od {offer.qty} komada, i kad su modeli različiti.</p>
      </div>
    </div>
  );
}

export function TrustRow() {
  return (
    <ul className="exit-trust-row" aria-label="Uslovi kupovine">
      <li className="exit-trust-item">
        <Truck aria-hidden />
        <span>
          Besplatna dostava<small>2–5 radnih dana</small>
        </span>
      </li>
      <li className="exit-trust-item">
        <Banknote aria-hidden />
        <span>
          Plaćate pouzećem<small>kad preuzmete paket</small>
        </span>
      </li>
      <li className="exit-trust-item">
        <RefreshCw aria-hidden />
        <span>
          Besplatna zamena broja<small>u roku od {SIZE_EXCHANGE.days} dana</small>
        </span>
      </li>
    </ul>
  );
}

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
    <section className="exit-value" aria-labelledby="exit-value-title">
      <h2 id="exit-value-title">Šta dobijate za {din(Number(product.retail))}</h2>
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
    </section>
  );
}
