import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Banknote, Percent, RefreshCw, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ecommerce } from "@/lib/analytics";
import { SIZE_EXCHANGE } from "@/lib/brand";
import { BUNDLE } from "@/lib/discounts";
import { din, minPrice } from "@/lib/home-content";
import { productsQuery } from "@/lib/product-queries";
import duo from "@/assets/exit-concrete-duo-mobile.webp.asset.json";
import trio from "@/assets/exit-concrete-trio.webp.asset.json";

/** Phones get the portrait campaign photo, tablets and computers the wide one. */
export const HERO_IMAGES = { phone: duo.url, wide: trio.url, wideFrom: 768 } as const;

const PERKS = [
  { icon: Truck, title: "Besplatna dostava", text: "po celoj Srbiji" },
  { icon: Banknote, title: "Plaćanje pouzećem", text: "kuriru, bez kartice" },
  { icon: RefreshCw, title: "Zamena veličine", text: `besplatna, ${SIZE_EXCHANGE.days} dana` },
  { icon: Percent, title: `${BUNDLE.pct}% popusta`, text: `za ${BUNDLE.minQty} ili više komada` },
] as const;

function Signature({ className }: { className: string }) {
  return (
    <div className={className}>
      <p lang="en" className="home-hero-tagline">
        it’s only one
      </p>
      <p className="home-hero-mark">Premium denim · Novi Pazar</p>
      <span className="home-hero-flag" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    </div>
  );
}

export function HomeHero() {
  const { data: products } = useSuspenseQuery(productsQuery());
  const from = minPrice(products);
  return (
    <section className="home-hero" aria-labelledby="home-title">
      <div className="home-hero-media">
        <picture>
          <source
            media={`(min-width: ${HERO_IMAGES.wideFrom}px)`}
            srcSet={trio.url}
            width={1600}
            height={900}
          />
          <img
            src={duo.url}
            width={828}
            height={907}
            alt="EXIT kampanja: muškarci u farmerkama, chino i cargo pantalonama ispred betonskog zida"
            fetchPriority="high"
            decoding="async"
          />
        </picture>
        <Signature className="home-hero-signature home-hero-signature-photo" />
      </div>
      <div className="home-hero-copy">
        <Signature className="home-hero-signature home-hero-signature-text" />
        <h1 id="home-title">Muške farmerke proizvedene u Srbiji</h1>
        <p className="home-hero-lead">
          Farmerke, chino i džeparke iz naše fabrike u Novom Pazaru{from ? `, od ${din(from)}` : ""}
          . Plaćaš kuriru kad paket stigne.
        </p>
        <div className="home-hero-actions">
          <Button asChild className="home-hero-cta">
            <Link to="/katalog" onClick={() => ecommerce.cta("shop_all", "hero")}>
              Pogledaj modele
            </Link>
          </Button>
          <a href="#krojevi" className="home-text-link">
            Kako da izaberem kroj
          </a>
        </div>
        <ul className="home-perks" aria-label="Uslovi kupovine">
          {PERKS.map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <Icon aria-hidden="true" />
              <span>
                <strong>{title}</strong>
                {text}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
