import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Layout } from "@/components/Layout";
import { useCart } from "@/hooks/useCart";
import { useCartCatalog } from "@/hooks/useCartCatalog";
import { useInView } from "@/hooks/useInView";
import { CartLine, RemovedNotice } from "@/components/CartLine";
import { CartUpsell } from "@/components/CartUpsell";
import { CartAssurance, CartTotals, CheckoutSteps, HelpLine } from "@/components/CartPerks";
import { deliveryWindow, din, itemsLabel, lineKey } from "@/lib/cart-helpers";
import { ecommerce } from "@/lib/analytics";

export const Route = createFileRoute("/korpa")({
  head: () => ({
    meta: [
      { property: "og:title", content: "Korpa — EXIT Denim" },
      {
        property: "og:description",
        content: "Vaša korpa. Plaćanje pouzećem, dostava širom Srbije.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },

      { title: "Korpa — EXIT Denim" },
      { name: "description", content: "Vaša korpa. Plaćanje pouzećem, dostava širom Srbije." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const { items, count, total } = useCart();
  const { info, blocking } = useCartCatalog(true);
  const [eta, setEta] = useState<string | null>(null);
  const ctaRef = useRef<HTMLDivElement>(null);
  const ctaVisible = useInView(ctaRef, items.length > 0);

  useEffect(() => setEta(deliveryWindow()), []);

  useEffect(() => {
    if (items.length === 0) return;
    ecommerce.viewCart(
      items.map((i) => ({
        item_id: i.sku,
        item_name: i.name,
        item_variant: i.size,
        price: i.unitPrice,
        quantity: i.quantity,
      })),
      total,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);

  const cta = (className = "") =>
    blocking ? (
      <button type="button" disabled className={`exit-cta ${className}`}>
        Završi kupovinu
      </button>
    ) : (
      <Link to="/kasa" className={`exit-cta ${className}`}>
        Završi kupovinu <ArrowRight aria-hidden="true" />
      </Link>
    );

  return (
    <Layout footer="compact">
      <section className="exit-cart-page container-x">
        {items.length > 0 && <CheckoutSteps current={1} />}
        <header className="exit-cart-page-head">
          <h1>Korpa</h1>
          {count > 0 && <span>{itemsLabel(count)}</span>}
        </header>

        {items.length === 0 ? (
          <div className="exit-cart-empty exit-cart-empty-page">
            <RemovedNotice className="mb-6 w-full max-w-md" />
            <ShoppingBag aria-hidden="true" />
            <p className="exit-cart-empty-title">Korpa je prazna</p>
            <p className="exit-cart-empty-text">
              Izaberite model i veličinu, pa ga dodajte u korpu.
            </p>
            <Link to="/katalog" className="btn-primary mt-2">
              Pogledajte modele
            </Link>
          </div>
        ) : (
          <div className="exit-cart-grid">
            <div className="exit-cart-main">
              <RemovedNotice className="mb-2" />
              <ul className="exit-cart-lines">
                {items.map((it) => (
                  <CartLine key={lineKey(it)} item={it} info={info.get(lineKey(it)) ?? null} />
                ))}
              </ul>
            </div>

            <aside className="exit-cart-aside" aria-label="Zbir porudžbine">
              <div className="exit-cart-summary">
                <CartTotals detailed removable />
                {eta && <p className="exit-sum-note">Stiže okvirno {eta}</p>}
                {blocking && (
                  <p role="alert" className="exit-cart-problem mt-4">
                    Promenite veličinu ili uklonite označeni model da biste nastavili.
                  </p>
                )}
                <div ref={ctaRef} className="mt-4">
                  {cta()}
                </div>
              </div>
              <CartAssurance className="mt-5" />
              <HelpLine className="mt-4" />
            </aside>

            <div className="exit-cart-more">
              <CartUpsell variant="page" />
              <Link to="/katalog" className="exit-text-link">
                Nastavi kupovinu
              </Link>
            </div>
          </div>
        )}
      </section>

      {items.length > 0 && (
        <div
          className="exit-sticky-cta lg:hidden"
          data-show={!ctaVisible || undefined}
          aria-hidden={ctaVisible}
        >
          <div className="exit-sticky-total">
            <span>Ukupno</span>
            <b>{din(total)}</b>
          </div>
          {blocking ? (
            <button
              type="button"
              disabled
              className="exit-cta"
              tabIndex={ctaVisible ? -1 : undefined}
            >
              Završi kupovinu
            </button>
          ) : (
            <Link to="/kasa" className="exit-cta" tabIndex={ctaVisible ? -1 : undefined}>
              Završi kupovinu <ArrowRight aria-hidden="true" />
            </Link>
          )}
        </div>
      )}
    </Layout>
  );
}
