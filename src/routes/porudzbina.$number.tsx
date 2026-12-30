import { createFileRoute, Link, useParams, useSearch } from "@tanstack/react-router";
import { usePullRefresh } from "@/hooks/usePullRefresh";
import { useEffect, useState, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Package, MapPin } from "lucide-react";
import { Layout } from "@/components/Layout";
import { lookupCustomerOrder } from "@/lib/customer-orders.functions";
import { BRAND, SIZE_EXCHANGE } from "@/lib/brand";
import { phoneHref, whatsappHref } from "@/lib/contact";
import { discountLabel } from "@/lib/discounts";
import { CheckoutSteps } from "@/components/CartPerks";
import { SecondPairOffer } from "@/components/SecondPairOffer";
import { FitFeedback } from "@/components/fit/FitFeedback";

// Stari linkovi su nosili email u adresi; i dalje rade, ali kasa ga više tu ne stavlja.
const search = (s: Record<string, unknown>): { email?: string } =>
  typeof s.email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email) ? { email: s.email } : {};

export const Route = createFileRoute("/porudzbina/$number")({
  validateSearch: search,
  head: () => ({
    meta: [
      { property: "og:title", content: "Vaša porudžbina — EXIT Denim" },
      { property: "og:description", content: "Status vaše porudžbine." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },

      { title: "Vaša porudžbina — EXIT Denim" },
      { name: "description", content: "Status vaše porudžbine." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OrderPage,
});

const STATUS_LABEL: Record<string, string> = {
  pending: "U pripremi",
  confirmed: "Potvrđena",
  shipped: "Poslata",
  delivered: "Isporučena",
  cancelled: "Otkazana",
};

type Who = { email?: string; phone?: string };

/** Podaci koje je kasa ostavila u ovoj kartici odmah posle porudžbine. */
function readHandoff(number: string): Who | null {
  try {
    const raw = sessionStorage.getItem("exit_last_order");
    if (!raw) return null;
    const h = JSON.parse(raw);
    if (h?.number !== number) return null;
    if (h.email) return { email: h.email };
    if (h.phone) return { phone: h.phone };
    return null;
  } catch {
    return null;
  }
}

function OrderPage() {
  const { number } = useParams({ from: "/porudzbina/$number" });
  const { email: searchEmail } = useSearch({ from: "/porudzbina/$number" });
  const lookup = useServerFn(lookupCustomerOrder);

  const [contact, setContact] = useState(searchEmail ?? "");
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);

  const shown = useRef<Who | null>(null);

  const fetchOrder = async (who: Who) => {
    setLoading(true); setError(null);
    try {
      const r = await lookup({ data: { orderNumber: number, ...who } });
      if (!r) setError("Porudžbina nije pronađena. Proverite broj porudžbine i email ili telefon.");
      setOrder(r);
      if (r) shown.current = who;
      setTried(true);
    } catch {
      setError("Porudžbina trenutno ne može da se prikaže. Pokušajte ponovo za minut.");
      setTried(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const who = searchEmail ? { email: searchEmail } : readHandoff(number);
    if (who) fetchOrder(who);
  }, []); // eslint-disable-line

  // Povlačenje nadole proverava status; ako ne uspe, porudžbina ostaje kakva je bila na ekranu.
  usePullRefresh(() =>
    shown.current
      ? lookup({ data: { orderNumber: number, ...shown.current } }).then((r) => r && setOrder(r))
      : undefined,
  );

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = contact.trim();
    if (!v) return;
    fetchOrder(v.includes("@") ? { email: v } : { phone: v });
  };

  const discount = Number(order?.discount ?? 0);
  const delivered = order?.status === "delivered";

  return (
    <Layout footer={order ? "compact" : "full"}>
      <section className={`container-x max-w-3xl ${order ? "exit-order-done" : "py-12 md:py-16"}`}>
        {order ? (
          <>
            <CheckoutSteps current={3} />
            {order.secondPair > 0 && shown.current && (
              <SecondPairOffer key={order.order_number} order={order} who={shown.current} />
            )}
            <div className="flex items-start gap-4">
              <div className="exit-order-check">
                <CheckCircle2 aria-hidden="true" />
              </div>
              <div>
                <p className="exit-order-kicker">Hvala na poverenju</p>
                <h1 className="exit-order-title">{delivered ? "Porudžbina je isporučena" : "Porudžbina je primljena"}</h1>
                <p className="mt-3 text-muted-foreground">
                  Broj porudžbine: <span className="mono font-semibold text-foreground">{order.order_number}</span> · Status:{" "}
                  <span className="font-semibold text-foreground">{STATUS_LABEL[order.status] || order.status}</span>
                </p>
                {!delivered && <p className="mt-1 text-sm text-muted-foreground">Porudžbina je odmah spremna za pakovanje i šalje se u roku od 1–2 radna dana. Plaćate kuriru kad stigne.</p>}
              </div>
            </div>

            {delivered && order.feedback && shown.current && (
              <FitFeedback
                key={order.order_number}
                orderNumber={order.order_number}
                who={shown.current}
                items={order.feedback}
              />
            )}

            <div className="mt-10 grid md:grid-cols-2 gap-6">
              <div className="exit-order-card">
                <h2 className="exit-order-label"><MapPin aria-hidden="true" /> Isporuka</h2>
                <div className="mt-4 text-sm space-y-0.5">
                  <div className="font-medium">{order.customer_name}</div>
                  <div>{order.shipping_address}</div>
                  <div>{order.shipping_postal} {order.shipping_city}</div>
                  <div className="text-muted-foreground">{order.shipping_country}</div>
                </div>
              </div>
              <div className="exit-order-card">
                <h2 className="exit-order-label"><Package aria-hidden="true" /> Rezime</h2>
                <div className="mt-4 space-y-1.5 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">Međuzbir</span><span className="tabular-nums">{Number(order.subtotal).toLocaleString("sr-RS")} din</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Dostava</span><span className="tabular-nums">{Number(order.shipping_cost) === 0 ? "Besplatna" : `${Number(order.shipping_cost).toLocaleString("sr-RS")} din`}</span></div>
                  {discount > 0 && (
                    <div className="flex justify-between text-[var(--action-text)]">
                      <span>{discountLabel(order.promo_code)}</span>
                      <span className="tabular-nums">−{discount.toLocaleString("sr-RS")} din</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 mt-2 border-t border-border font-semibold"><span>Ukupno pouzećem</span><span className="tabular-nums">{Number(order.total).toLocaleString("sr-RS")} din</span></div>
                </div>
              </div>
            </div>

            <div className="mt-6 exit-order-card exit-order-items">
              <h2 className="exit-order-label">Artikli</h2>
              <ul className="divide-y divide-border">
                {order.customer_order_items?.map((it: any) => (
                  <li key={it.id} className="py-3 flex justify-between gap-4 text-sm">
                    <div>
                      <div className="font-medium">{it.product_name}</div>
                      <div className="text-[13px] text-muted-foreground">Veličina {it.size} · {it.quantity} kom</div>
                    </div>
                    <div className="tabular-nums whitespace-nowrap">{(Number(it.unit_price) * it.quantity).toLocaleString("sr-RS")} din</div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 exit-order-card exit-order-help text-sm">
              <div className="font-semibold">{delivered ? "Treba da promenite veličinu?" : "Treba da promenite veličinu ili adresu?"}</div>
              <p className="mt-1 text-muted-foreground">
                {!delivered && "Javite se što pre, dok paket nije poslat. "}Zamena veličine je moguća u roku od {SIZE_EXCHANGE.days} dana, a troškove zamene snosi EXIT.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <a className="btn-outline" href={phoneHref}>{BRAND.phoneLabel}</a>
                <a
                  className="btn-outline"
                  href={whatsappHref(`Zdravo, imam pitanje u vezi porudžbine ${order.order_number}.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  WhatsApp
                </a>
              </div>
            </div>

            <div className="mt-8 flex gap-3">
              <Link to="/katalog" className="btn-outline">Nastavi sa kupovinom</Link>
            </div>
          </>
        ) : (
          <>
            <div className="eyebrow">Praćenje porudžbine</div>
            <h1 className="mt-4 text-3xl md:text-4xl">Porudžbina {number}</h1>
            <p className="mt-3 text-muted-foreground">Unesite email ili broj telefona kojim ste poručili da vidite status.</p>
            <form onSubmit={onSubmit} className="mt-8 flex flex-col sm:flex-row gap-3 max-w-md">
              <input
                type="text"
                required
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="Email ili 064 123 4567"
                autoComplete="email"
                aria-label="Email ili telefon"
                className="flex-1 border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:border-foreground"
              />
              <button type="submit" disabled={loading} className="btn-primary">
                {loading ? "..." : "Prikaži"}
              </button>
            </form>
            {loading && !tried && <p className="mt-4 text-sm text-muted-foreground">Učitavam porudžbinu…</p>}
            {tried && error && <p className="mt-4 text-sm text-destructive">{error}</p>}
          </>
        )}
      </section>
    </Layout>
  );
}
