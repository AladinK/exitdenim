import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { CITY_PAGES } from "@/lib/gradovi";

/** Gradske stranice za online kupovinu. Radnje su javne, ali se na početnoj ne ističu (vlasnik, 24. 12. 2026). */
export function HomeCities() {
  return (
    <section className="exit-cities px-5 md:px-12 py-10 md:py-14 border-t border-border" aria-labelledby="cities-title">
      <div className="grid gap-6 md:grid-cols-[1fr_1.6fr] md:items-start">
        <div>
          <h2 id="cities-title" className="text-2xl md:text-3xl leading-tight">Stiže na tvoju adresu, u celoj Srbiji.</h2>
          <p className="mt-4 text-muted-foreground leading-relaxed max-w-sm">Dostava je besplatna, a plaćaš kuriru kad paket stigne.</p>
        </div>
        <ul className="exit-city-list">
          {CITY_PAGES.filter((c) => c.country === "RS").map((c) => (
            <li key={c.slug}>
              <Link to="/muske-farmerke-{$grad}" params={{ grad: c.slug }}>
                <span>{c.name}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
