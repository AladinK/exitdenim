import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, ShoppingBag, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useCart } from "@/hooks/useCart";
import { useCartCatalog } from "@/hooks/useCartCatalog";
import { CartLine, RemovedNotice } from "@/components/CartLine";
import { CartUpsell } from "@/components/CartUpsell";
import { CartTotals } from "@/components/CartPerks";
import { deliveryWindow, itemsLabel, lineKey } from "@/lib/cart-helpers";

/**
 * Fioka korpe (otvara se posle „Dodaj u korpu“). Mirna i kratka: potvrda dodavanja, stavke,
 * jedna ponuda za drugi par i dole samo ukupno i jedno dugme. Vlasnik, 8.12.2026: stara fioka je
 * zauzimala pola ekrana zbirom i dugmadima i ponavljala isti popust pet puta.
 */
export function CartDrawer() {
  const { items, count, open, setOpen, lastAdded } = useCart();
  const { info, blocking } = useCartCatalog(open);
  const [eta, setEta] = useState<string | null>(null);
  const [addedKey, setAddedKey] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      setAddedKey(null);
      return;
    }
    setEta(deliveryWindow());
    // Fioka otvorena odmah posle dodavanja: potvrdimo šta je dodato.
    if (lastAdded && Date.now() - lastAdded.at < 2000) setAddedKey(lastAdded.key);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
    // lastAdded se čita samo u trenutku otvaranja.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, setOpen]);

  // Potvrda dodavanja ostaje nekoliko sekundi, pa se skloni.
  useEffect(() => {
    if (!addedKey) return;
    const t = window.setTimeout(() => setAddedKey(null), 4000);
    return () => window.clearTimeout(t);
  }, [addedKey]);

  const close = () => setOpen(false);
  const added = addedKey ? items.find((i) => lineKey(i) === addedKey) : undefined;

  return (
    <>
      <div
        onClick={close}
        className={`exit-cart-overlay fixed inset-0 z-50 bg-foreground/40 transition-opacity duration-300 ${
          open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
        aria-hidden="true"
      />
      <div
        className="exit-cart-drawer fixed top-0 right-0 z-50 h-full w-full max-w-[440px] bg-background flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-label="Korpa"
        aria-hidden={!open}
        {...(!open ? { inert: true } : {})}
      >
        <header className="exit-drawer-head">
          <h2>Korpa {count > 0 && <span>{itemsLabel(count)}</span>}</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={close}
            aria-label="Zatvori korpu"
            className="exit-drawer-close"
          >
            <X aria-hidden="true" />
          </button>
        </header>

        {added && (
          <p role="status" className="exit-drawer-added">
            <Check aria-hidden="true" />
            <span>
              Dodato u korpu: {added.name}, veličina {added.size}
            </span>
          </p>
        )}

        <div className="exit-drawer-scroll" data-cart-scroll>
          {items.length === 0 ? (
            <div className="exit-cart-empty">
              <RemovedNotice className="mb-6 w-full" />
              <ShoppingBag aria-hidden="true" />
              <p className="exit-cart-empty-title">Korpa je prazna</p>
              <p className="exit-cart-empty-text">
                Izaberite model i veličinu, pa ga dodajte u korpu.
              </p>
              <Link to="/katalog" onClick={close} className="btn-primary mt-2">
                Pogledajte modele
              </Link>
            </div>
          ) : (
            <>
              <RemovedNotice className="mx-5 mt-4" />
              <ul className="exit-cart-lines px-5">
                {items.map((it) => (
                  <CartLine
                    key={lineKey(it)}
                    item={it}
                    info={info.get(lineKey(it)) ?? null}
                    onNavigate={close}
                  />
                ))}
              </ul>
              <CartUpsell variant="drawer" enabled={open} onNavigate={close} />
              <div className="px-5 pb-6 pt-2 text-center">
                <button type="button" onClick={close} className="exit-text-link">
                  Nastavi kupovinu
                </button>
              </div>
            </>
          )}
        </div>

        {items.length > 0 && (
          <footer className="exit-drawer-foot">
            <CartTotals removable />
            <p className="exit-drawer-note">
              Dostava besplatna{eta ? ` · stiže okvirno ${eta}` : ""}
            </p>
            {blocking && (
              <p role="alert" className="exit-cart-problem mt-3">
                Promenite veličinu ili uklonite označeni model da biste nastavili.
              </p>
            )}
            {blocking ? (
              <button type="button" disabled className="exit-cta mt-3">
                Završi kupovinu
              </button>
            ) : (
              <Link to="/kasa" onClick={close} className="exit-cta mt-3">
                Završi kupovinu <ArrowRight aria-hidden="true" />
              </Link>
            )}
            <p className="exit-cta-note">Plaćate kuriru kad stigne paket. Bez kartice.</p>
          </footer>
        )}
      </div>
    </>
  );
}
