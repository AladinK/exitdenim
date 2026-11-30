import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Percent } from "lucide-react";
import { catalogStateQuery, productsQuery } from "@/lib/product-queries";
import { CatalogUnavailable } from "@/components/CatalogUnavailable";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/ProductCard";
import { BUNDLE } from "@/lib/discounts";
import { din, minPrice, models, soldOut } from "@/lib/home-content";

const FILTERS = [
  { label: "Svi krojevi", fits: [] },
  { label: "Uži", fits: ["Slim", "Regular Slim"] },
  { label: "Opušteni", fits: ["Relaxed"] },
  { label: "Šire nogavice", fits: ["Bootcut", "Flare"] },
  { label: "Skraćeni", fits: ["Cropped"] },
];

// Eight on computers (two rows of four); phones show the first six (see .home-grid in styles.css).
const SHOWN = 8;

export function HomeCollection() {
  const { data: products } = useSuspenseQuery(productsQuery());
  // Samo kada baza ne odgovara: umesto prazne liste ide obaveštenje sa kontaktom.
  const { data: catalogState } = useSuspenseQuery(catalogStateQuery());
  const catalogDown = catalogState === "down" && products.length === 0;
  const [active, setActive] = useState(0);
  const filter = FILTERS[active] ?? FILTERS[0];
  const matching = products.filter((p) => !filter.fits.length || filter.fits.includes(p.fit));
  // Models with sizes in stock first; the order within each group stays the catalog's.
  const visible = [...matching]
    .sort((a, b) => Number(soldOut(a)) - Number(soldOut(b)))
    .slice(0, SHOWN);
  const from = minPrice(products);
  return (
    <section className="home-section home-collection" aria-labelledby="models-heading">
      <div className="home-head">
        <h2 id="models-heading">Muške farmerke i pantalone</h2>
        {products.length > 0 && (
          <p className="home-head-meta">
            {models(products.length)}
            {from ? ` · od ${din(from)}` : ""}
          </p>
        )}
      </div>
      <div role="group" aria-label="Izaberi kroj" className="home-chips">
        {FILTERS.map((f, i) => (
          <Button
            key={f.label}
            variant="outline"
            aria-pressed={active === i}
            onClick={() => setActive(i)}
            className="home-chip"
          >
            {f.label}
          </Button>
        ))}
      </div>
      {catalogDown ? (
        <CatalogUnavailable />
      ) : visible.length > 0 ? (
        <div className="home-grid">
          {visible.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <div className="home-empty">
          <p>Trenutno nema modela u ovom kroju.</p>
          <Button variant="outline" onClick={() => setActive(0)}>
            Pogledaj ostale krojeve
          </Button>
        </div>
      )}
      {!catalogDown && (
        <div className="home-collection-foot">
          <Button asChild variant="outline" className="home-all">
            <Link to="/katalog">Pogledaj sve modele</Link>
          </Button>
          <p className="home-bundle">
            <Percent aria-hidden="true" />
            <span>
              <strong>
                Uzmi {BUNDLE.minQty} ili više komada i dobij {BUNDLE.pct}% popusta
              </strong>{" "}
              na celu porudžbinu. Popust se sam računa u korpi.
            </span>
          </p>
        </div>
      )}
    </section>
  );
}
