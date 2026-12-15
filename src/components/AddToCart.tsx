import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "@tanstack/react-router";
import { ShoppingBag, Check } from "lucide-react";
import { useCart } from "@/hooks/useCart";
import { ecommerce, itemFromProduct } from "@/lib/analytics";
import type { ProductWithStock } from "@/lib/products.functions";
import { Button } from "@/components/ui/button";
import { FitAdvisor } from "@/components/FitAdvisor";
import { InseamInfo } from "@/components/InseamInfo";
import { PriceTag } from "@/components/PriceTag";
import { TrustRow } from "@/components/ProductValue";
import { BundleSelector, type BundleGoal } from "@/components/BundleSelector";
import { inBundleOffer } from "@/lib/promotion-validator";
import { fewSizesLeft } from "@/lib/sale";
import { track } from "@/lib/analytics";

export function AddToCart({ product }: { product: ProductWithStock }) {
  const { add, setOpen } = useCart();
  const [size, setSize] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const [needSize, setNeedSize] = useState(false);
  // Koliko pari kupac namerava da uzme (1, EXIT DUO ili EXIT TRIO). U korpu uvek ide samo ovaj par.
  const [goal, setGoal] = useState<BundleGoal>(1);
  const inOffer = inBundleOffer(product);
  const navigate = useNavigate();
  const [showSticky, setShowSticky] = useState(false);
  const [mounted, setMounted] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const sizesRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);

  // Sticky mobile bar appears once the inline block scrolls out of view.
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([entry]) => setShowSticky(!entry.isIntersecting),
      { rootMargin: "-80px 0px 0px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const pickSize = (s: string) => {
    setSize(s);
    setNeedSize(false);
    ecommerce.selectSize(itemFromProduct(product), s);
  };

  const onAdd = (buyNow = false) => {
    if (!size) {
      setNeedSize(true);
      // Ceo blok je visok (savetnik, dugmad): na sredinu ekrana dolaze brojevi, ne savetnik.
      (sizesRef.current ?? rootRef.current)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    add(
      {
        productId: product.id,
        sku: product.sku,
        slug: product.slug,
        name: product.name,
        size,
        unitPrice: Number(product.retail),
        image: product.image_url,
        bundle: inOffer,
      },
      1,
    );
    ecommerce.addToCart(itemFromProduct(product, { item_variant: size }));
    setAdded(true);
    setTimeout(() => setAdded(false), 1400);
    if (buyNow) navigate({ to: "/kasa" });
    else setOpen(true);
  };

  const sizeButtons = (compact = false) =>
    product.sizes.map((s) => {
      const stock = product.stock?.[s] ?? 0;
      const disabled = stock <= 0;
      const active = size === s;
      return (
        <Button variant="outline"
          key={s}
          type="button"
          disabled={disabled}
          onClick={() => pickSize(s)}
          className={`${compact ? "min-w-[44px] px-2.5 py-2 text-[13px]" : "min-w-[52px] px-3 py-3 text-sm"} font-medium border transition-all tabular-nums ${
            active
              ? "border-foreground bg-foreground text-background"
              : disabled
                ? "border-border text-muted-foreground line-through cursor-not-allowed opacity-50"
                : "border-border hover:border-foreground"
          }`}
          aria-pressed={active}
          aria-label={`Veličina ${s}${disabled ? " (nema na stanju)" : ""}`}
        >
          {s}
        </Button>
      );
    });

  return (
    <div ref={rootRef} className="exit-purchase-controls">
      {inOffer && (
        <BundleSelector
          price={Number(product.retail)}
          value={goal}
          onChange={(g) => {
            setGoal(g);
            track("bundle_select", { item_id: product.sku, pairs: g });
          }}
        />
      )}
      <div className="flex items-baseline justify-between">
        <div className="eyebrow">Izaberite veličinu</div>
      </div>

      <div ref={sizesRef} className="mt-4 flex flex-wrap gap-2">{sizeButtons()}</div>
      {needSize && !size && (
        <p role="alert" className="mt-3 text-[12px] font-semibold text-primary">Izaberite broj da biste nastavili.</p>
      )}
      {(() => {
        // Samo iz stvarnog stanja: koje veličine su ostale, bez tvrdnji o brzini prodaje.
        const left = fewSizesLeft(Object.fromEntries(product.sizes.map((s) => [s, product.stock?.[s] ?? 0])));
        if (!left) return null;
        return (
          <p className="mt-3 text-[12px] font-semibold text-accent">
            {left.length === 1 ? `Na stanju je još samo broj ${left[0]}.` : `Na stanju su još samo brojevi ${left.join(" i ")}.`}
          </p>
        );
      })()}

      <InseamInfo inseam={product.inseam_cm} sizes={product.sizes} selected={size} />

      <FitAdvisor product={product} picked={size} onPick={pickSize} />

      {/* Uz DUO ili TRIO glavno dugme dodaje ovaj par i otvara korpu sa izborom ostalih;
          jedan par se i tada poručuje jednim dodirom, drugim dugmetom. */}
      <Button
        onClick={() => onAdd(goal === 1)}
        className="mt-6 w-full inline-flex items-center justify-center gap-2 py-4 text-sm uppercase tracking-[0.2em] font-semibold bg-primary text-primary-foreground hover:bg-primary/90 transition-all"
      >
        {goal === 1 ? "Naruči odmah" : goal === 2 ? "Dodaj i izaberi drugi par" : "Dodaj i izaberi još 2 para"}
      </Button>
      <Button variant="outline"
        onClick={() => onAdd(goal !== 1)}
        className="mt-2 w-full inline-flex items-center justify-center gap-2 py-3.5 text-sm uppercase tracking-[0.2em] font-medium border border-foreground hover:bg-foreground hover:text-background transition-all"
      >
        {added ? (
          <>
            <Check className="w-4 h-4" /> Dodato u korpu
          </>
        ) : !size ? (
          "Izaberi veličinu"
        ) : goal === 1 ? (
          <>
            <ShoppingBag className="w-4 h-4" /> Dodaj u korpu
          </>
        ) : (
          "Naruči samo ovaj par"
        )}
      </Button>

      <TrustRow />

      {/* Mobile sticky add-to-cart */}
      {mounted &&
        createPortal(
          <div
            className={`lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/97 backdrop-blur-xl transition-transform duration-300 ${
              showSticky ? "translate-y-0" : "translate-y-full"
            }`}
            style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
          >
            <div className="px-4 pt-2.5 pb-3">
              <div className="flex gap-1.5 overflow-x-auto scrollbar-none pb-2">{sizeButtons(true)}</div>
              <div className="flex items-center gap-3">
                <div className="shrink-0">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Cena</div>
                  <PriceTag product={product} size="bar" />
                </div>
                <Button
                  onClick={() => onAdd()}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 text-[12.5px] uppercase tracking-[0.18em] font-semibold bg-primary text-primary-foreground"
                >
                  {added ? (
                    <>
                      <Check className="w-4 h-4" /> Dodato
                    </>
                  ) : size ? (
                    <>
                      <ShoppingBag className="w-4 h-4" /> Dodaj u korpu
                    </>
                  ) : (
                    "Izaberi veličinu"
                  )}
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
