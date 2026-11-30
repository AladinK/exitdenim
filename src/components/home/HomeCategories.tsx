import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { categorySummary, din, models } from "@/lib/home-content";
import { homeAssetsQuery, productsQuery } from "@/lib/product-queries";

/** Category photos are the ones the owner sets in the admin (site assets category_*). */
export function HomeCategories() {
  const { data: products } = useSuspenseQuery(productsQuery());
  const { data: assets } = useSuspenseQuery(homeAssetsQuery());
  const categories = categorySummary(products).filter((c) => c.count > 0 || products.length === 0);
  return (
    <section className="home-section home-categories" aria-labelledby="categories-heading">
      <div className="home-head">
        <h2 id="categories-heading">Farmerke, chino i cargo pantalone</h2>
        <p className="home-head-meta">Sve šijemo u našoj fabrici u Novom Pazaru.</p>
      </div>
      <div className="home-category-grid">
        {categories.map((c) => {
          const photo = assets[c.asset];
          return (
            <Link key={c.kind} to={c.to} className="home-category">
              <span className="home-category-photo">
                {photo?.url && (
                  <img
                    src={photo.url}
                    alt={photo.alt || c.alt}
                    width={1086}
                    height={1358}
                    loading="lazy"
                    decoding="async"
                  />
                )}
              </span>
              <span className="home-category-name">
                {c.name}
                <ArrowRight aria-hidden="true" />
              </span>
              {c.count > 0 && (
                <span className="home-category-meta">
                  {models(c.count)}
                  {c.from ? ` · od ${din(c.from)}` : ""}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
