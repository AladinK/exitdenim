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
import { BundlePartners } from "@/components/BundlePartners";
import { useBundlePartners } from "@/hooks/useBundlePartners";
import { bestDiscount } from "@/lib/discounts";
import { bundleLines, din } from "@/lib/cart-helpers";
import { readSize, rememberSize } from "@/lib/shopper-context";
import { inBundleOffer } from "@/lib/promotion-validator";
import { fewSizesLeft } from "@/lib/sale";
import { track } from "@/lib/analytics";

export function AddToCart({ product }: { product: ProductWithStock }) {
  const { add, setOpen, items, promo, total: cartTotal } = useCart();
  const [size, setSize] = useState<string | null>(null);
  // Broj koji je stranica sama izabrala: po savetniku ili po ranijem izboru kupca.
  const [auto, setAuto] = useState<"advisor" | "memory" | null>(null);
  const manual = useRef(false);
  const [missingPartner, setMissingPartner] = useState<string | null>(null);
  const partnersRef = useRef<HTMLDivElement>(null);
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

  // Paket izabran na početnoj (?paket=2 ili 3): strana se otvara sa njim i predlaže ostale parove.
  useEffect(() => {
    const wanted = Number(new URLSearchParams(window.location.search).get("paket"));
    if (inOffer && (wanted === 2 || wanted === 3)) setGoal(wanted);
    // Samo pri otvaranju strane.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  const sizeInStock = (s: string) => product.sizes.includes(s) && (product.stock?.[s] ?? 0) > 0;

  // Kupac je broj već birao na drugom modelu: ovde je izabran odmah, ako ga ima na stanju.
  useEffect(() => {
    const remembered = readSize();
    if (remembered && sizeInStock(remembered) && !manual.current) {
      setSize((current) => current ?? remembered);
      setAuto((current) => current ?? "memory");
    }
    // Samo pri otvaranju modela (komponenta se pravi iznova za svaki model).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Kupac je popunio savetnik: bira se broj koji savetnik preporučuje za ovaj kroj.
  const onAdvice = (advised: string | null) => {
    if (manual.current || !advised || !sizeInStock(advised)) return;
    setSize(advised);
    setAuto("advisor");
    setNeedSize(false);
  };

  const pickSize = (s: string) => {
    manual.current = true;
    setAuto(null);
    setSize(s);
    setNeedSize(false);
    rememberSize(s);
    ecommerce.selectSize(itemFromProduct(product), s);
  };

  // Paket: ostale parove predlaže sistem (kroj koji kupac gleda, njegov broj).
  const { partners, complete, canSwap, swap, setPartnerSize } = useBundlePartners(
    product,
    inOffer ? goal : 1,
    size,
  );
  const withPartners = goal > 1 && complete;
  // Koliko se stvarno doplaćuje za ceo paket, po istom obračunu kao korpa i server.
  const packLines = [
    { price: Number(product.retail), quantity: 1, eligible: inOffer },
    ...partners.map((p) => ({ price: Number(p.product.retail), quantity: 1, eligible: true })),
  ];
  const allLines = [...bundleLines(items), ...packLines];
  const packCost =
    allLines.reduce((sum, l) => sum + l.price * l.quantity, 0) -
    bestDiscount(allLines, promo?.pct ?? 0).amount -
    cartTotal;

  const onAdd = (buyNow = false, pack = false) => {
    if (!size) {
      setNeedSize(true);
      // Ceo blok je visok (savetnik, dugmad): na sredinu ekrana dolaze brojevi, ne savetnik.
      (sizesRef.current ?? rootRef.current)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const others = pack ? partners : [];
    const noSize = others.find((p) => !p.size);
    if (noSize) {
      setMissingPartner(noSize.product.id);
      partnersRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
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
    for (const p of others) {
      add(
        {
          productId: p.product.id,
          sku: p.product.sku,
          slug: p.product.slug,
          name: p.product.name,
          size: p.size!,
          unitPrice: Number(p.product.retail),
          image: p.product.image_url,
          bundle: true,
        },
        1,
      );
      ecommerce.addToCart(itemFromProduct(p.product, { item_variant: p.size! }));
    }
    if (others.length) {
      track("bundle_add", { item_id: product.sku, pairs: others.length + 1, suggested: true });
    }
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
            setMissingPartner(null);
            track("bundle_select", { item_id: product.sku, pairs: g });
          }}
        />
      )}
      {goal > 1 && (
        <div ref={partnersRef}>
          <BundlePartners
            partners={partners}
            canSwap={canSwap}
            missingId={missingPartner}
            onSwap={swap}
            onSize={(id, value) => {
              setPartnerSize(id, value);
              setMissingPartner(null);
            }}
          />
          {missingPartner && (
            <p role="alert" className="mt-2 text-[12px] font-semibold text-primary">
              Izaberite broj i za predloženi par.
            </p>
          )}
        </div>
      )}
      <div className="flex items-baseline justify-between">
        <div className="eyebrow">Izaberite veličinu</div>
      </div>

      <div ref={sizesRef} className="mt-4 flex flex-wrap gap-2">{sizeButtons()}</div>
      {needSize && !size && (
        <p role="alert" className="mt-3 text-[12px] font-semibold text-primary">Izaberite broj da biste nastavili.</p>
      )}
      {size && auto && (
        <p className="mt-3 text-[12px] text-muted-foreground">
          {auto === "advisor"
            ? `Broj ${size} je izabran po vašim merama iz savetnika.`
            : `Broj ${size} je izabran jer ste ga birali ranije.`}{" "}
          Možete ga promeniti.
        </p>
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

      <FitAdvisor product={product} picked={size} onPick={pickSize} onAdvice={onAdvice} />

      {/* Uz DUO ili TRIO glavno dugme dodaje ovaj par i otvara korpu sa izborom ostalih;
          jedan par se i tada poručuje jednim dodirom, drugim dugmetom. */}
      {/* Uz DUO ili TRIO sistem sam predlaže ostale parove: glavno dugme poručuje ceo paket po
          ceni koja na njemu piše. Dok predloga nema (katalog se učitava), dodaje ovaj par i
          otvara korpu sa izborom ostalih. Jedan par ostaje na jedan dodir. */}
      <Button
        onClick={() => (withPartners ? onAdd(true, true) : onAdd(goal === 1))}
        className="mt-6 w-full inline-flex items-center justify-center gap-2 py-4 text-sm uppercase tracking-[0.2em] font-semibold bg-primary text-primary-foreground hover:bg-primary/90 transition-all"
      >
        {goal === 1
          ? "Naruči odmah"
          : withPartners
            ? `Naruči ${goal === 2 ? "oba para" : "sva 3 para"} · ${din(packCost)}`
            : goal === 2
              ? "Dodaj i izaberi drugi par"
              : "Dodaj i izaberi još 2 para"}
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
