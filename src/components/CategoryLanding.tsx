import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Layout } from "@/components/Layout";
import { ProductCard } from "@/components/ProductCard";
import { JeansBrowser } from "@/components/JeansBrowser";
import { catalogStateQuery, productsQuery } from "@/lib/product-queries";
import { CatalogUnavailable } from "@/components/CatalogUnavailable";
import { LANDING_PAGES, landingHasModels, landingItems, type LandingPage } from "@/lib/landing-pages";
import type { Catalog } from "@/lib/products.functions";

const BASE = "https://www.exit.fashion";

/** `catalog` je rezultat loadera; bez modela u prodaji stranica ne ide u indeks (vidi landingHasModels). */
export function landingHead(l: LandingPage, catalog?: Catalog) {
  const items = catalog ? landingItems(l, catalog.products).filter((p) => p.slug) : [];
  const empty = !!catalog && catalog.state !== "down" && !landingHasModels(l, catalog.products);
  return {
    meta: [
      { title: l.title },
      ...(empty ? [{ name: "robots", content: "noindex, follow" }] : []),
      { name: "description", content: l.description },
      { property: "og:title", content: l.title },
      { property: "og:description", content: l.description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: BASE + l.path },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: BASE + l.path }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Početna", item: BASE + "/" },
            { "@type": "ListItem", position: 2, name: "Svi modeli", item: BASE + "/katalog" },
            { "@type": "ListItem", position: 3, name: l.h1, item: BASE + l.path },
          ],
        }),
      },
      ...(items.length
        ? [
            {
              type: "application/ld+json",
              children: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "CollectionPage",
                name: l.h1,
                description: l.description,
                url: BASE + l.path,
                inLanguage: "sr-Latn",
                mainEntity: {
                  "@type": "ItemList",
                  numberOfItems: items.length,
                  itemListElement: items.map((p, i) => ({
                    "@type": "ListItem",
                    position: i + 1,
                    name: p.name,
                    url: `${BASE}/proizvod/${p.slug}`,
                  })),
                },
              }),
            },
          ]
        : []),
    ],
  };
}

export function CategoryLanding({ page }: { page: LandingPage }) {
  const { data } = useSuspenseQuery(productsQuery());
  const items = landingItems(page, data ?? []);
  // Samo kada baza ne odgovara: umesto prazne liste ide obaveštenje sa kontaktom.
  const { data: catalogState } = useSuspenseQuery(catalogStateQuery());
  const catalogDown = catalogState === "down" && (data ?? []).length === 0;
  return (
    <Layout>
      <section className="exit-category-heading container-x pt-10 md:pt-16 pb-8">
        <nav aria-label="Putanja" className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          <Link to="/" className="hover:text-foreground">Početna</Link> / <Link to="/katalog" className="hover:text-foreground">Svi modeli</Link> / <span>{page.h1}</span>
        </nav>
        <h1 className="mt-4 text-[clamp(2.25rem,6vw,4.5rem)] leading-none">{page.h1}</h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">{page.intro}</p>
      </section>

      <section className="container-x pb-16" aria-label="Modeli">
        {catalogDown ? (
          <CatalogUnavailable />
        ) : page.path === "/jeans" && items.length ? (
          <JeansBrowser items={items} />
        ) : items.length ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3 md:gap-x-5 gap-y-8 md:gap-y-12">
            {items.map((p, i) => <ProductCard key={p.id} product={p} first={i} />)}
          </div>
        ) : (
          <p className="text-muted-foreground">Novi modeli stižu uskoro. <Link to="/katalog" className="underline">Pogledaj sve modele</Link>.</p>
        )}
      </section>

      <section className="container-x pb-16 grid md:grid-cols-2 gap-10 max-w-5xl">
        {page.sections.map((s) => (
          <div key={s.h}>
            <h2 className="text-xl md:text-2xl">{s.h}</h2>
            <p className="mt-3 text-muted-foreground leading-relaxed">{s.p}</p>
          </div>
        ))}
      </section>

      <section className="container-x pb-16 max-w-3xl">
        <h2 className="text-xl md:text-2xl">Česta pitanja</h2>
        <div className="mt-4 divide-y divide-border border-y border-border">
          {page.faq.map((f) => (
            <details key={f.q} className="py-4 group">
              <summary className="cursor-pointer font-medium">{f.q}</summary>
              <p className="mt-2 text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="container-x pb-20">
        <h2 className="text-xl">Pogledaj još</h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {LANDING_PAGES.filter((l) => l.path !== page.path && (catalogDown || landingHasModels(l, data ?? []))).map((l) => (
            <li key={l.path}><a href={l.path} className="inline-block border border-border px-3 py-1.5 text-sm hover:border-foreground">{l.label}</a></li>
          ))}
          <li><Link to="/vodic-za-farmerke" className="inline-block border border-border px-3 py-1.5 text-sm hover:border-foreground">Vodič: kako izabrati farmerke</Link></li>
        </ul>
      </section>
    </Layout>
  );
}
