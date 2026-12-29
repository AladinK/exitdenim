import { useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import { catalogStateQuery, productsQuery } from "@/lib/product-queries";
import { CatalogUnavailable } from "@/components/CatalogUnavailable";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/ProductCard";
import { homePicks } from "@/lib/merchandising";
import { SHADES, shadeOf } from "@/lib/shades";
import { BUNDLE_BASE_TOTALS } from "@/lib/bundle-pricing";
import type { BundleGoal } from "@/components/AddToCart";

// Nijanse (22. 12. 2026, vlasnik: „boje nekako interesantno ljudima“): krugovi u bojama koje
// modeli zaista imaju (polje `color` iz kataloga). Prikazuje se samo nijansa koja ima model.
export function HomeCollection({ goal = null, onClearGoal }: { goal?: BundleGoal | null; onClearGoal?: () => void }) {
  const { data: products } = useSuspenseQuery(productsQuery());
  // Samo kada baza ne odgovara: umesto prazne liste ide obaveštenje sa kontaktom.
  const { data: catalogState } = useSuspenseQuery(catalogStateQuery());
  const catalogDown = catalogState === "down" && products.length === 0;
  const [shade, setShade] = useState<string | null>(null);
  // Samo najskuplji dostupni modeli po punoj ceni (vlasnik, 29. 12. 2026).
  const picks = homePicks(products);
  const shades = SHADES.map((s) => ({
    ...s,
    count: picks.filter((p) => shadeOf(p.color)?.key === s.key).length,
  })).filter((s) => s.count > 0);
  const chosen = shades.find((s) => s.key === shade) ?? null;
  const visible = picks.filter((p) => !chosen || shadeOf(p.color)?.key === chosen.key).slice(0, 8);
  return (
    <section id="modeli" className="exit-collection px-4 md:px-8 py-9 md:py-14" aria-labelledby="models-heading">
      <div className="flex items-end justify-between gap-4">
        <h2 id="models-heading" className="text-lg md:text-xl">Pronađi svoj par.</h2>
        <Button asChild variant="link" className="h-auto px-0 text-foreground"><Link to="/katalog">Svi modeli <ArrowUpRight /></Link></Button>
      </div>
      {goal && goal > 1 && (
        <div className="exit-goal" role="status">
          <p>
            <strong>{goal === 2 ? "EXIT DUO" : "EXIT TRIO"}, {(goal === 2 ? BUNDLE_BASE_TOTALS.duo : BUNDLE_BASE_TOTALS.trio).toLocaleString("sr-RS")} din.</strong>{" "}
            Izaberi prvi par, a {goal === 2 ? "drugi" : "druga dva"} ti predlažemo u tvom broju.
          </p>
          <button type="button" onClick={onClearGoal}>Samo jedan par</button>
        </div>
      )}
      {shades.length > 1 && (
        <div className="exit-shades mt-5" role="group" aria-label="Izaberi nijansu">
          <div className="exit-shade-row">
            {shades.map((s) => (
              <button
                key={s.key}
                type="button"
                className="exit-shade"
                style={{ "--shade": s.swatch } as CSSProperties}
                aria-pressed={chosen?.key === s.key}
                aria-label={`${s.label}, ${s.count} ${s.count === 1 ? "model" : "modela"}`}
                title={s.label}
                onClick={() => setShade(chosen?.key === s.key ? null : s.key)}
              />
            ))}
          </div>
          <p className="exit-shade-name" aria-live="polite">
            {chosen ? (
              <>
                <strong>{chosen.label}</strong> · {chosen.count} {chosen.count === 1 ? "model" : "modela"}
              </>
            ) : (
              "Nijansa"
            )}
          </p>
        </div>
      )}
      {catalogDown ? (
        <CatalogUnavailable />
      ) : visible.length > 0 ? (
        <div key={chosen?.key ?? "sve"} className="exit-showroom-grid exit-showroom-swap grid gap-x-2 md:gap-x-3 gap-y-7 mt-6">
          {visible.map((product) => <ProductCard key={product.id} product={product} bundle={goal === 2 || goal === 3 ? goal : undefined} />)}
        </div>
      ) : (
        <div className="min-h-56 flex flex-col justify-center items-start gap-4">
          <p>Trenutno nema modela u ovoj nijansi.</p>
          <Button variant="outline" onClick={() => setShade(null)}>Pogledaj sve modele</Button>
        </div>
      )}
      {!catalogDown && (
        <Button asChild variant="outline" className="mt-8 h-12 w-full px-8 md:w-auto">
          <Link to="/katalog">Pogledaj sve modele ({products.length})</Link>
        </Button>
      )}
    </section>
  );
}
