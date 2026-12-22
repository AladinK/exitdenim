import { useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import { catalogStateQuery, productsQuery } from "@/lib/product-queries";
import { CatalogUnavailable } from "@/components/CatalogUnavailable";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/ProductCard";
import { soldOut } from "@/lib/home-content";
import { SHADES, shadeOf } from "@/lib/shades";
import { BUNDLE_BASE_TOTALS } from "@/lib/bundle-pricing";
import type { BundleGoal } from "@/components/BundleSelector";

const FILTERS = [
  { label: "Svi krojevi", fits: [] },
  { label: "Uži", fits: ["Slim", "Regular Slim"] },
  { label: "Opušteni", fits: ["Relaxed"] },
  { label: "Šire nogavice", fits: ["Bootcut", "Flare"] },
  { label: "Skraćeni", fits: ["Cropped"] },
];

// Nijanse (22. 12. 2026, vlasnik: „boje nekako interesantno ljudima“): krugovi u bojama koje
// modeli zaista imaju (polje `color` iz kataloga). Prikazuje se samo nijansa koja ima model.
export function HomeCollection({ goal = null, onClearGoal }: { goal?: BundleGoal | null; onClearGoal?: () => void }) {
  const { data: products } = useSuspenseQuery(productsQuery());
  // Samo kada baza ne odgovara: umesto prazne liste ide obaveštenje sa kontaktom.
  const { data: catalogState } = useSuspenseQuery(catalogStateQuery());
  const catalogDown = catalogState === "down" && products.length === 0;
  const [active, setActive] = useState(0);
  const [shade, setShade] = useState<string | null>(null);
  const filter = FILTERS[active] ?? FILTERS[0];
  const shades = SHADES.map((s) => ({
    ...s,
    count: products.filter((p) => shadeOf(p.color)?.key === s.key).length,
  })).filter((s) => s.count > 0);
  const chosen = shades.find((s) => s.key === shade) ?? null;
  const matching = products
    .filter((p) => !filter.fits.length || filter.fits.includes(p.fit))
    .filter((p) => !chosen || shadeOf(p.color)?.key === chosen.key);
  // Modeli sa veličinama na stanju idu prvi; redosled unutar grupe ostaje kao u katalogu.
  const visible = [...matching].sort((a, b) => Number(soldOut(a)) - Number(soldOut(b))).slice(0, 4);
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
      <div role="group" aria-label="Izaberi kroj" className="flex flex-wrap gap-2 mt-4 mb-6">
        {FILTERS.map((f, i) => (
          <Button key={f.label} variant="fashion" aria-pressed={active === i} onClick={() => setActive(i)} className={`h-9 px-3 text-xs ${active === i ? "bg-primary text-primary-foreground hover:bg-primary/90" : ""}`}>{f.label}</Button>
        ))}
      </div>
      {catalogDown ? (
        <CatalogUnavailable />
      ) : visible.length > 0 ? (
        <div key={`${active}-${chosen?.key ?? "sve"}`} className="exit-showroom-grid exit-showroom-swap grid gap-x-2 md:gap-x-3 gap-y-7">
          {visible.map((product) => <ProductCard key={product.id} product={product} bundle={goal === 2 || goal === 3 ? goal : undefined} />)}
        </div>
      ) : (
        <div className="min-h-56 flex flex-col justify-center items-start gap-4">
          <p>Trenutno nema modela u ovom kroju i nijansi.</p>
          <Button variant="outline" onClick={() => { setActive(0); setShade(null); }}>Pogledaj sve modele</Button>
        </div>
      )}
      {matching.length > 4 && (
        <Button asChild variant="link" className="mt-6 h-auto px-0 text-foreground">
          <Link to="/katalog">Pogledaj još {matching.length - 4} u katalogu <ArrowUpRight /></Link>
        </Button>
      )}
    </section>
  );
}
