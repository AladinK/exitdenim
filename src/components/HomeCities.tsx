import { Link } from "@tanstack/react-router";
import { ArrowRight, MapPin } from "lucide-react";
import { CITY_PAGES } from "@/lib/gradovi";
import { PLACE_COUNT } from "@/lib/prodajna-mesta";

/**
 * „Kupi u svom gradu“: gradovi sa EXIT radnjom koju je vlasnik potvrdio idu prvi (sa brojem
 * radnji), pa ostale gradske stranice. Linkovi vode na postojeće /muske-farmerke-<grad>.
 */
export function HomeCities() {
  const withStore = CITY_PAGES.filter((c) => c.stores.length > 0);
  const others = CITY_PAGES.filter((c) => c.stores.length === 0);
  return (
    <section className="exit-cities px-5 md:px-12 py-10 md:py-14 border-t border-border" aria-labelledby="cities-title">
      <div className="grid gap-6 md:grid-cols-[1fr_1.6fr] md:items-start">
        <div>
          <p className="text-xs text-muted-foreground mb-4">RADNJE</p>
          <h2 id="cities-title" className="text-2xl md:text-3xl leading-tight">Probaj ih uživo, u svom gradu.</h2>
          <p className="mt-4 text-muted-foreground leading-relaxed max-w-sm">EXIT farmerke prodaju radnje u {PLACE_COUNT} gradova. Ako ti je lakše, poruči ovde i plati kuriru.</p>
          <Link to="/prodajna-mesta" className="mt-5 inline-flex items-center gap-2 text-sm underline underline-offset-4">Mapa svih prodajnih mesta <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div>
          <ul className="exit-city-list">
            {withStore.map((c) => (
              <li key={c.slug}>
                <Link to="/muske-farmerke-{$grad}" params={{ grad: c.slug }}>
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  <span>{c.name}</span>
                  <small>{c.stores.length === 1 ? "EXIT radnja" : `${c.stores.length} EXIT radnje`}</small>
                </Link>
              </li>
            ))}
          </ul>
          {others.length > 0 && (
            <p className="mt-4 text-sm text-muted-foreground leading-relaxed">
              Muške farmerke i u:{" "}
              {others.map((c, i) => (
                <span key={c.slug}>
                  <Link to="/muske-farmerke-{$grad}" params={{ grad: c.slug }} className="underline underline-offset-4 text-foreground">{c.name}</Link>
                  {i < others.length - 1 ? ", " : ""}
                </span>
              ))}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
