import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Clock } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ChoiceSheet } from "@/components/ChoiceSheet";
import { SmartImg } from "@/components/SmartImg";
import { useFitAdvice } from "@/hooks/useFit";
import { track } from "@/lib/analytics";
import { cardModel, cardName } from "@/lib/card-name";
import { addSecondPair } from "@/lib/customer-orders.functions";
import { acceptable } from "@/lib/fit/resolve";
import { traceOf } from "@/lib/fit/types";
import { CARD_WIDTHS } from "@/lib/image-urls";
import { NEAR, featured } from "@/lib/merchandising";
import { productsQuery } from "@/lib/product-queries";
import { inBundleOffer } from "@/lib/promotion-validator";
import { din } from "@/lib/sale";
import { clock, secondPairPrice } from "@/lib/second-pair";
import { readShopperContext, rememberSize, sizeAfter, sizeFit } from "@/lib/shopper-context";

type Order = {
  order_number: string;
  secondPair: number;
  customer_order_items: { product_sku: string; size: string }[];
};

/**
 * Posle porudžbine od jednog para: prozor i traka sa odbrojavanjem za drugi par (second-pair.ts).
 * Zatvoren prozor ostavlja traku, pa kupac može da se predomisli dok vreme teče. Jedan dodir
 * dodaje par na istu adresu; ništa se ne kuca ponovo.
 */
export function SecondPairOffer({
  order,
  who,
}: {
  order: Order;
  who: { email?: string; phone?: string };
}) {
  // Preostalo vreme stiže sa servera, pa tačan sat na telefonu nije uslov.
  const [end] = useState(() => performance.now() + order.secondPair * 1000);
  const [left, setLeft] = useState(order.secondPair);
  const [open, setOpen] = useState(true);
  const [sku, setSku] = useState<string | null>(null);
  const first = order.customer_order_items[0];
  /** Brojevi koje je kupac sam birao, po kroju: ranije i ovde. Broj sa drugog kroja se ne prenosi. */
  const [manual, setManual] = useState(() => readShopperContext().manual);
  const [state, setState] = useState<"idle" | "sending" | string>("idle");
  const [done, setDone] = useState<{ orderNumber: string; total: number } | null>(null);
  const send = useServerFn(addSecondPair);
  const { data: products = [] } = useQuery(productsQuery());
  const { forProduct, pending } = useFitAdvice();

  useEffect(() => {
    if (done) return;
    const t = window.setInterval(
      () => setLeft(Math.max(0, Math.ceil((end - performance.now()) / 1000))),
      250,
    );
    return () => window.clearInterval(t);
  }, [end, done]);

  const bought = products.find((p) => p.sku === first.product_sku);
  const picks = useMemo(() => {
    const fit = String(bought?.fit ?? "Regular Slim");
    const order = [fit, ...(NEAR[fit] ?? [])];
    const rank = (f: unknown) => order.indexOf(String(f)) + 1 || 9;
    return featured(
      products.filter(
        (p) =>
          p.category === "jeans" &&
          p.sku !== first.product_sku &&
          inBundleOffer(p) &&
          (p.stock?.[first.size] ?? 0) > 0,
      ),
    )
      .sort((a, b) => rank(a.fit) - rank(b.fit))
      .slice(0, 6);
  }, [products, bought, first.product_sku, first.size]);
  const chosen = picks.find((p) => p.sku === sku) ?? picks[0];

  if (done) {
    return (
      <p className="exit-offer-on" role="status">
        <Check aria-hidden="true" /> Drugi par je dodat ({din(done.total)}, porudžbina{" "}
        {done.orderNumber}). Pakujemo ga zajedno sa prvim.
      </p>
    );
  }
  if (left <= 0 || !chosen) return null;
  const price = secondPairPrice(Number(chosen.retail));
  const sizes = Object.keys(chosen.stock ?? {})
    .filter((s) => chosen.stock[s] > 0)
    .sort((a, b) => Number(a) - Number(b));
  const fit = sizeFit(chosen);
  const { size: picked, advice } = sizeAfter(
    { fit: sizeFit(bought ?? {}), size: first.size },
    chosen,
    manual,
    forProduct,
  );
  // Trag se šalje samo kad je preporuka za ovaj model i prikazana.
  const advised = acceptable(advice);
  /** Broj po merama se još računa: dodaje se samo onaj koji je kupac sam izabrao. */
  const waiting = pending && !(fit && manual[fit]);

  const buy = async () => {
    if (!picked || waiting) return;
    setState("sending");
    try {
      const r = await send({
        data: {
          orderNumber: order.order_number,
          ...who,
          productId: chosen.id!,
          size: picked,
          fit: advice && advised ? traceOf(advice) : undefined,
          shownTotal: price,
        },
      });
      track("drugi_par_dodat", { value: r.total });
      setDone(r);
      setOpen(false);
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      setState(
        /^(Veličina|Artikal|Ponuda|Iznos)/.test(m)
          ? m
          : "Nije uspelo. Pokušaj ponovo, par neće biti dodat dvaput.",
      );
    }
  };
  return (
    <>
      <div className="exit-deal-bar">
        <Clock aria-hidden="true" />
        <span>
          Drugi par za <b>{din(price)}</b>
        </span>
        <strong role="timer">{clock(left)}</strong>
        <button type="button" onClick={() => setOpen(true)}>
          Izaberi
        </button>
      </div>
      <ChoiceSheet open={open} title="Dodaj još jedan par" onClose={() => setOpen(false)}>
        <div className="exit-deal-time">
          <strong>{clock(left)}</strong>
          <span>
            Toliko još možeš da dodaš drugi par po ceni iz paketa. Šaljemo ga u istom paketu.
          </span>
        </div>
        <p className="exit-deal-price">
          {din(price)} <span>umesto {din(Number(chosen.retail))}</span>
        </p>
        <div className="exit-deal-models" role="group" aria-label="Model">
          {picks.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={p === chosen}
              onClick={() => setSku(p.sku!)}
            >
              <SmartImg
                src={p.image_url}
                widths={CARD_WIDTHS}
                sizes="130px"
                alt=""
                loading="lazy"
              />
              <b>{cardName(p)}</b>
              <small>{cardModel(p)}</small>
            </button>
          ))}
        </div>
        <div className="exit-deal-sizes" role="group" aria-label="Broj">
          {sizes.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={s === picked}
              onClick={() => {
                if (fit) setManual((m) => ({ ...m, [fit]: s }));
                rememberSize(s, fit);
              }}
            >
              {s}
            </button>
          ))}
        </div>
        {advised && <p className="exit-deal-note mb-3">Preporučen broj za ovaj model: {advised}</p>}
        {state !== "idle" && state !== "sending" && (
          <p className="exit-deal-error" role="alert">
            {state}
          </p>
        )}
        <button
          type="button"
          className="exit-cta"
          disabled={!picked || waiting || state === "sending"}
          onClick={buy}
        >
          {state === "sending" ? "Dodajem…" : `Poruči i ovaj par · ${din(price)}`}
        </button>
        <p className="exit-deal-note">
          {picked ? `Broj ${picked}, na istu adresu.` : "Izaberi broj za ovaj model."} Plaćaš kuriru
          kad paket stigne.
        </p>
        <button type="button" className="exit-deal-no" onClick={() => setOpen(false)}>
          Ne, dovoljan mi je jedan
        </button>
      </ChoiceSheet>
    </>
  );
}
