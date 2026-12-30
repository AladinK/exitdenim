import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, X, ExternalLink, Plus, Trash2, Upload, Pencil } from "lucide-react";
import { Layout } from "@/components/Layout";
import { FitAccuracyTab } from "@/components/admin/FitAccuracyTab";
import { supabase } from "@/integrations/supabase/client";
import {
  listPartners, setPartnerStatus, listAllOrders, updateOrderStatus, adminStats,
  adminListProducts, upsertProduct, deleteProduct, upsertStock,
  listAllCustomerOrders, updateCustomerOrderStatus, setCustomerOrderPaketomat, aiFillProduct,
} from "@/lib/admin.functions";
import { adminListSiteAssets, upsertSiteAsset, deleteSiteAsset, HOME_ASSET_KEYS, type HomeAssetKey } from "@/lib/site-assets.functions";
import { getMyProfile } from "@/lib/orders.functions";
import { parseInseamDraft } from "@/lib/inseam";
import { warmImageVariants } from "@/lib/image-warm";
import { INTRO_MAX_DAYS, MIN_PRICE, SALE_MAX_DAYS, dateLabel, priceFloorError, saleInfo } from "@/lib/sale";
import { introInputError, introLastDay } from "@/lib/promotion-validator";
import { MeasurementsTab } from "@/components/admin/MeasurementsTab";

type CartEv = { event: string; product_name: string | null; size: string | null; device: string | null; session_id: string | null; created_at: string };

const EVENT_LABEL: Record<string, string> = {
  add_to_cart: "Korpa",
  begin_checkout: "Kasa",
  checkout_form: "Popunjava podatke",
  checkout_error: "Slanje nije prošlo",
  order_sent: "Poručeno",
};

function ActivityTab() {
  const [rows, setRows] = useState<CartEv[]>([]);
  const [orders, setOrders] = useState<string[]>([]);
  const [days, setDays] = useState(7);
  useEffect(() => {
    const since = new Date(Date.now() - days * 86400000).toISOString();
    supabase.from("cart_events").select("event, product_name, size, device, session_id, created_at")
      .gte("created_at", since).order("created_at", { ascending: false }).limit(5000)
      .then(({ data }) => setRows((data as CartEv[]) || []));
    supabase.from("customer_orders").select("created_at").gte("created_at", since)
      .then(({ data }) => setOrders((data || []).map((o) => o.created_at)));
  }, [days]);
  const atc = rows.filter((r) => r.event === "add_to_cart");
  // Koraci se broje po poseti, ne po redu: jedna poseta može imati više redova.
  const count = (event: string) =>
    new Set(rows.filter((r) => r.event === event).map((r) => r.session_id ?? r.created_at)).size;
  const reasons = Object.entries(
    rows
      .filter((r) => r.event === "checkout_error")
      .reduce<Record<string, number>>((m, r) => {
        const k = r.product_name || "nepoznato";
        m[k] = (m[k] || 0) + 1;
        return m;
      }, {}),
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5) as [string, number][];
  const top = (key: "product_name" | "size") => {
    const m: Record<string, number> = {};
    atc.forEach((r) => { const k = r[key] || "—"; m[k] = (m[k] || 0) + 1; });
    return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 5);
  };
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) + "%" : "—");
  return (
    <div className="space-y-8">
      <div className="flex gap-2">
        {[[1, "Danas"], [7, "7 dana"], [30, "30 dana"]].map(([d, l]) => (
          <button key={d} onClick={() => setDays(d as number)}
            className={`px-4 py-2 text-sm border ${days === d ? "border-foreground" : "border-border text-muted-foreground"}`}>{l}</button>
        ))}
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[["Dodali u korpu", count("add_to_cart")], ["Ušli u kasu", count("begin_checkout")], ["Počeli da popunjavaju", count("checkout_form")], ["Neuspelo slanje", count("checkout_error")], ["Završene porudžbine", orders.length], ["Korpa → porudžbina", pct(orders.length, count("add_to_cart"))]].map(([l, v]) => (
          <div key={l as string} className="border border-border p-6 bg-card">
            <div className="text-4xl font-display font-bold tabular-nums">{v}</div>
            <div className="text-xs uppercase tracking-wider text-muted-foreground mt-2">{l}</div>
          </div>
        ))}
      </div>
      <div className="grid md:grid-cols-2 gap-6">
        {([["Najčešće dodavani modeli", top("product_name")], ["Najčešće veličine", top("size")], ["Zašto kasa ne prolazi", reasons]] as const).map(([t, list]) => (
          <div key={t} className="border border-border p-6">
            <div className="eyebrow mb-3">{t}</div>
            {list.length === 0 ? <div className="text-sm text-muted-foreground">Još nema podataka.</div> :
              list.map(([k, n]) => <div key={k} className="flex justify-between text-sm py-1"><span>{k}</span><span className="tabular-nums">{n}</span></div>)}
          </div>
        ))}
      </div>
      <div className="border border-border p-6">
        <div className="eyebrow mb-3">Poslednja aktivnost</div>
        {rows.slice(0, 20).map((r, i) => (
          <div key={i} className="flex justify-between text-sm py-1 gap-3">
            <span>{EVENT_LABEL[r.event] ?? r.event} · {r.product_name || "—"} {r.size ? `· ${r.size}` : ""}</span>
            <span className="text-muted-foreground whitespace-nowrap">{r.device} · {new Date(r.created_at).toLocaleString("sr-RS")}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

type AdminProduct = {
  id: string;
  slug: string; sku: string; name: string;
  category: "jeans" | "chino" | "cargo";
  fit: "Slim" | "Regular Slim" | "Relaxed" | "Bootcut" | "Flare" | "Cargo" | "Cropped";
  fabric: string; weight: string; color: string;
  sizes: string[];
  wholesale: number; retail: number; moq: number;
  delivery: string;
  description: string | null;
  image_url: string | null;
  gallery?: string[];
  active: boolean; sort_order: number;
  on_sale?: boolean;
  /** Upisuje baza kad počne sniženje (najniža cena u 30 dana pre toga); admin ih ne šalje. */
  sale_reference_price?: number | null;
  sale_started_at?: string | null;
  /** Učestvuje u paketima EXIT DUO / EXIT TRIO (podrazumevano da). */
  bundle_offer?: boolean;
  /** Uvodna cena novog modela: redovna cena koja sledi i poslednji dan uvodne cene. */
  intro_regular_price?: number | null;
  intro_until?: string | null;
  created_at?: string;
  /** Dužina nogavice po broju, cm (unutrašnji šav); null dok vlasnik ne upiše. */
  inseam_cm?: Record<string, number> | null;
  /** Visina modela sa fotografija, cm (natpis ispod galerije). */
  model_height_cm?: number | null;
  stock: Record<string, number>;
};

const STD_SIZES = ["31","32","33","34","36","38","40"];

const EMPTY: AdminProduct = {
  id: "",
  slug: "", sku: "", name: "",
  category: "jeans", fit: "Slim",
  fabric: "98% pamuk, 2% elastin",
  weight: "12 oz", color: "Indigo",
  sizes: [...STD_SIZES],
  wholesale: 0, retail: 0, moq: 10,
  delivery: "5-7 dana",
  description: "",
  image_url: null,
  active: true, sort_order: 0,
  inseam_cm: null,
  // Vlasnik: model koji nosi farmerke na fotografijama je visok 195 cm.
  model_height_cm: 195,
  stock: Object.fromEntries(STD_SIZES.map((s) => [s, 100])),
};

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [
      { name: "description", content: "Upravljanje EXIT Denim proizvodima i porudžbinama." },
      { property: "og:title", content: "Admin — EXIT Denim B2B" },
      { property: "og:description", content: "Upravljanje EXIT Denim proizvodima i porudžbinama." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
{ title: "Admin — EXIT Denim B2B" }] }),
  component: Admin,
});

function Admin() {
  const fetchMe = useServerFn(getMyProfile);
  const fetchPartners = useServerFn(listPartners);
  const fetchOrders = useServerFn(listAllOrders);
  const fetchStats = useServerFn(adminStats);
  const setStatus = useServerFn(setPartnerStatus);
  const updateOrder = useServerFn(updateOrderStatus);
  const fetchProducts = useServerFn(adminListProducts);
  const saveProduct = useServerFn(upsertProduct);
  const removeProduct = useServerFn(deleteProduct);
  const saveStock = useServerFn(upsertStock);
  const fetchCustomerOrders = useServerFn(listAllCustomerOrders);
  const updateCustomerOrder = useServerFn(updateCustomerOrderStatus);

  const fetchSiteAssets = useServerFn(adminListSiteAssets);
  const saveSiteAsset = useServerFn(upsertSiteAsset);
  const removeSiteAsset = useServerFn(deleteSiteAsset);

  const [tab, setTab] = useState<"products" | "home" | "partners" | "orders" | "kupci" | "stats" | "aktivnost" | "mere" | "tacnost">("products");
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [partners, setPartners] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [customerOrders, setCustomerOrders] = useState<any[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [siteAssets, setSiteAssets] = useState<Record<string, { url: string; alt: string | null; signed: string }>>({});

  useEffect(() => {
    fetchMe({}).then((r) => setAllowed(r.isAdmin));
  }, []); // eslint-disable-line

  const reload = async () => {
    if (tab === "partners") setPartners(await fetchPartners({}));
    if (tab === "orders") setOrders(await fetchOrders({}));
    if (tab === "kupci") setCustomerOrders(await fetchCustomerOrders({}));
    if (tab === "products") setProducts((await fetchProducts({})) as AdminProduct[]);
    if (tab === "stats") setStats(await fetchStats({}));
    if (tab === "home") setSiteAssets(await fetchSiteAssets({}));
  };
  useEffect(() => { if (allowed) reload(); }, [tab, allowed]); // eslint-disable-line

  if (allowed === null) return <Layout><div className="container-x py-32 text-center text-muted-foreground">...</div></Layout>;
  if (!allowed) return <Layout><div className="container-x py-32 text-center"><h1 className="text-3xl">Pristup zabranjen</h1></div></Layout>;

  return (
    <Layout>
      <section className="bg-foreground text-background">
        <div className="container-x py-10">
          <div className="eyebrow text-accent">Admin panel</div>
          <h1 className="mt-2 text-3xl md:text-4xl">EXIT Denim B2B uprava</h1>
        </div>
      </section>

      <div className="border-b border-border bg-background sticky top-16 z-20">
        <div className="container-x flex gap-1 overflow-x-auto">
          {[
            ["products", "Proizvodi"],
            ["home", "Početna"],
            ["partners", "Partneri (B2B)"],
            ["orders", "B2B narudžbe"],
            ["kupci", "Kupci (retail)"],
            ["stats", "Statistika"],
            ["aktivnost", "Aktivnost"],
            ["mere", "Mere"],
            ["tacnost", "Tačnost broja"],
          ].map(([k, l]) => (
            <button
              key={k}
              onClick={() => setTab(k as any)}
              className={`px-5 py-4 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
                tab === k ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >{l}</button>
          ))}
        </div>
      </div>

      <section className="py-10">
        <div className="container-x">
          {tab === "products" && (
            <ProductsTab
              products={products}
              editing={editing}
              setEditing={setEditing}
              onSave={async (p, stockEntries) => {
                const saved = await saveProduct({ data: stripStock(p) });
                if (stockEntries.length) {
                  await saveStock({ data: { productId: saved.id, entries: stockEntries } });
                }
                setEditing(null);
                reload();
              }}
              onDelete={async (id) => {
                if (!confirm("Obrisati ovaj artikal i sve zalihe?")) return;
                await removeProduct({ data: { id } });
                reload();
              }}
            />
          )}

          {tab === "home" && (
            <HomeAssetsTab
              assets={siteAssets}
              onSave={async (key: HomeAssetKey, url: string, alt: string | null) => {
                await saveSiteAsset({ data: { key, url, alt } });
                reload();
              }}
              onDelete={async (key: HomeAssetKey) => {
                if (!confirm("Vratiti default sliku za ovaj slot?")) return;
                await removeSiteAsset({ data: { key } });
                reload();
              }}
            />
          )}


          {tab === "partners" && (
            <div className="space-y-3">
              {partners.length === 0 && <div className="text-muted-foreground">Nema prijava.</div>}
              {partners.map((p) => (
                <div key={p.id} className="border border-border rounded-sm p-5 bg-card grid md:grid-cols-[1fr_auto] gap-4">
                  <div>
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="font-semibold text-lg">{p.boutique_name || "—"}</span>
                      <StatusPill status={p.status} />
                    </div>
                    <div className="text-sm text-muted-foreground mt-1">
                      {p.country || "—"} · {p.city || "—"} · {p.email}
                    </div>
                    <div className="text-sm mt-2 flex gap-4 flex-wrap text-muted-foreground">
                      {p.contact_person && <span>{p.contact_person}</span>}
                      {p.phone && <span>{p.phone}</span>}
                      {p.instagram && <a href={`https://instagram.com/${p.instagram.replace("@","")}`} target="_blank" rel="noopener" className="text-accent inline-flex items-center gap-1">{p.instagram} <ExternalLink className="w-3 h-3" /></a>}
                      {p.website && <a href={p.website.startsWith("http") ? p.website : `https://${p.website}`} target="_blank" rel="noopener" className="text-accent inline-flex items-center gap-1">{p.website} <ExternalLink className="w-3 h-3" /></a>}
                    </div>
                    {p.store_type && <div className="text-xs mt-2 text-muted-foreground">{p.store_type} · {p.monthly_qty || "?"} mjesečno</div>}
                    {p.message && <div className="mt-3 text-sm border-l-2 border-border pl-3 italic text-muted-foreground">{p.message}</div>}
                  </div>
                  <div className="flex md:flex-col gap-2 self-start">
                    {p.status !== "approved" && (
                      <button onClick={async () => { await setStatus({ data: { partnerId: p.id, status: "approved" } }); reload(); }} className="btn-primary text-xs px-3 py-2">
                        <Check className="w-3 h-3" /> Odobri
                      </button>
                    )}
                    {p.status !== "rejected" && (
                      <button onClick={async () => { await setStatus({ data: { partnerId: p.id, status: "rejected" } }); reload(); }} className="btn-outline text-xs px-3 py-2">
                        <X className="w-3 h-3" /> Odbij
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === "orders" && (
            <div className="space-y-3">
              {orders.length === 0 && <div className="text-muted-foreground">Nema poslatih narudžbi.</div>}
              {orders.map((o) => (
                <details key={o.id} className="border border-border rounded-sm bg-card">
                  <summary className="px-5 py-4 cursor-pointer flex items-center justify-between gap-4 flex-wrap">
                    <div>
                      <div className="font-semibold">{o.order_number} · {o.profiles?.boutique_name || "—"}</div>
                      <div className="text-xs text-muted-foreground">{o.profiles?.country} · {o.profiles?.city} · {new Date(o.submitted_at || o.created_at).toLocaleDateString("sr-RS")}</div>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-sm tabular-nums">{o.total_pieces} kom · €{Number(o.total_value).toFixed(2)}</span>
                      <OrderStatusPill status={o.status} />
                    </div>
                  </summary>
                  <div className="px-5 pb-5 border-t border-border">
                    <table className="w-full text-sm mt-3">
                      <thead className="text-xs text-muted-foreground uppercase">
                        <tr><th className="text-left py-1">SKU</th><th className="text-left">Artikal</th><th>Veličina</th><th>Kom</th><th>Cijena</th></tr>
                      </thead>
                      <tbody>
                        {(o.order_items || []).map((i: any) => (
                          <tr key={i.id} className="border-t border-border">
                            <td className="py-1">{i.products?.sku}</td>
                            <td>{i.products?.name}</td>
                            <td className="text-center">{i.size}</td>
                            <td className="text-center tabular-nums">{i.quantity}</td>
                            <td className="text-right tabular-nums">€{Number(i.unit_price).toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {o.note && <div className="mt-3 text-sm italic text-muted-foreground border-l-2 border-border pl-3">{o.note}</div>}
                    <div className="mt-4 flex gap-2 flex-wrap">
                      {(["submitted", "confirmed", "shipped", "cancelled"] as const).map((s) => (
                        <button
                          key={s}
                          onClick={async () => { await updateOrder({ data: { orderId: o.id, status: s } }); reload(); }}
                          disabled={o.status === s}
                          className={`px-3 py-1.5 text-xs border rounded-sm ${o.status === s ? "bg-foreground text-background border-foreground" : "border-border"}`}
                        >{s}</button>
                      ))}
                    </div>
                  </div>
                </details>
              ))}
            </div>
          )}

          {tab === "kupci" && (
            <div className="space-y-3">
              {customerOrders.length === 0 && <div className="text-muted-foreground">Još nema retail porudžbina.</div>}
              {customerOrders.map((o) => (
                <div key={o.id} className="border border-border rounded-sm bg-card">
                <details>
                  <summary className="px-5 py-4 cursor-pointer flex items-center justify-between gap-4 flex-wrap">
                    <div>
                      <div className="font-semibold">{o.order_number} · {o.customer_name}</div>
                      <div className="text-xs text-muted-foreground">
                        {o.customer_email || "bez e-maila"} · {o.customer_phone} · {o.shipping_city}, {o.shipping_postal} · {new Date(o.created_at).toLocaleString("sr-RS")}
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-sm tabular-nums">
                        {(o.customer_order_items || []).reduce((s: number, i: any) => s + i.quantity, 0)} kom · {Number(o.total).toLocaleString("sr-RS")} din
                      </span>
                      {o.shipping_method === "paketomat" && <span className="px-2 py-0.5 text-[10px] uppercase tracking-wider rounded-sm font-semibold border border-foreground">Paketomat</span>}
                      <CustomerOrderStatusPill status={o.status} />
                    </div>
                  </summary>
                  <div className="px-5 pb-5 border-t border-border">
                    <div className="grid md:grid-cols-2 gap-4 mt-3 text-sm">
                      <div>
                        <div className="text-xs uppercase text-muted-foreground mb-1">Adresa isporuke</div>
                        <div>{o.customer_name}</div>
                        <div>{o.shipping_address}</div>
                        <div>{o.shipping_postal} {o.shipping_city}</div>
                        <div>{o.customer_phone}</div>
                      </div>
                      <div>
                        <div className="text-xs uppercase text-muted-foreground mb-1">Plaćanje</div>
                        <div className="uppercase">{o.payment_method === "cod" ? "Pouzećem" : o.payment_method}</div>
                        <div className="text-xs text-muted-foreground mt-2">Dostava: {Number(o.shipping_cost).toLocaleString("sr-RS")} din</div>
                        <div className="text-xs text-muted-foreground">Ukupno: <b className="text-foreground">{Number(o.total).toLocaleString("sr-RS")} din</b></div>
                      </div>
                    </div>
                    <table className="w-full text-sm mt-4">
                      <thead className="text-xs text-muted-foreground uppercase">
                        <tr><th className="text-left py-1">SKU</th><th className="text-left">Artikal</th><th>Vel.</th><th>Kom</th><th className="text-right">Cijena</th></tr>
                      </thead>
                      <tbody>
                        {(o.customer_order_items || []).map((i: any) => (
                          <tr key={i.id} className="border-t border-border">
                            <td className="py-1">{i.product_sku}</td>
                            <td>{i.product_name}</td>
                            <td className="text-center">{i.size}</td>
                            <td className="text-center tabular-nums">{i.quantity}</td>
                            <td className="text-right tabular-nums">{Number(i.unit_price).toLocaleString("sr-RS")} din</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {o.note && <div className="mt-3 text-sm italic text-muted-foreground border-l-2 border-border pl-3">{o.note}</div>}
                    <div className="mt-4 flex gap-2 flex-wrap">
                      {(["pending", "confirmed", "shipped", "delivered", "cancelled"] as const).map((s) => (
                        <button
                          key={s}
                          onClick={async () => { await updateCustomerOrder({ data: { orderId: o.id, status: s } }); reload(); }}
                          disabled={o.status === s}
                          className={`px-3 py-1.5 text-xs border rounded-sm ${o.status === s ? "bg-foreground text-background border-foreground" : "border-border"}`}
                        >{s}</button>
                      ))}
                    </div>
                  </div>
                </details>
                <PaketomatControl order={o} onChange={reload} />
                </div>
              ))}
            </div>
          )}


          {tab === "stats" && stats && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                ["Ukupno partnera", stats.partners],
                ["Na čekanju", stats.pending],
                ["Aktivni upiti", stats.submitted],
                ["Potvrđene narudžbe", stats.confirmed],
              ].map(([l, v]) => (
                <div key={l as string} className="border border-border rounded-sm p-6 bg-card">
                  <div className="text-4xl font-display font-bold tabular-nums">{v as number}</div>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground mt-2">{l}</div>
                </div>
              ))}
            </div>
          )}
          {tab === "aktivnost" && <ActivityTab />}
          {tab === "mere" && <MeasurementsTab />}
          {tab === "tacnost" && <FitAccuracyTab />}
        </div>
      </section>
    </Layout>
  );
}

const PAKETOMAT_MESSAGES: Record<string, string> = {
  sent: "Podsetnik je poslat kupcu na e-mail.",
  already: "Podsetnik je već poslat ranije, nije poslat ponovo.",
  "no-email": "Kupac nije ostavio e-mail, pa podsetnik nije poslat. Pošalji mu poruku na telefon.",
  "not-configured": "Slanje e-maila nije podešeno na hostingu (RESEND_API_KEY), podsetnik nije poslat.",
  error: "Slanje podsetnika nije uspelo. Pokušaj ponovo.",
  none: "Porudžbina ide kurirom na adresu.",
};

/** Oznaka „ide na paketomat“ i e-mail podsetnik kupcu (rok 48 sati, plaćanje na kasi pumpe). */
function PaketomatControl({ order, onChange }: { order: any; onChange: () => void | Promise<void> }) {
  const setPaketomat = useServerFn(setCustomerOrderPaketomat);
  const on = order.shipping_method === "paketomat";
  const [editing, setEditing] = useState(false);
  const [point, setPoint] = useState<string>(order.pickup_point || "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const run = async (paketomat: boolean, resend = false) => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await setPaketomat({ data: { orderId: order.id, paketomat, pickupPoint: point, resend } });
      setMsg(PAKETOMAT_MESSAGES[r.reminder] ?? null);
      setEditing(false);
      await onChange();
    } catch (e) {
      setMsg(`Greška: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const form = (
    <div className="mt-3 space-y-2">
      <input
        value={point}
        onChange={(e) => setPoint(e.target.value)}
        maxLength={200}
        placeholder="Koji paketomat, npr. NIS Petrol, Novi Pazar, Ul. …"
        className="w-full border border-border rounded-sm px-3 py-2 text-sm bg-background"
      />
      <p className="text-xs text-muted-foreground">
        Pouzeće može da se plati samo na Poštinim paketomatima na NIS Petrol i Gazprom pumpama (na kasi pumpe).
        {!on && (order.customer_email
          ? " Kupcu odmah ide e-mail: preuzmi u roku od 48 sati, plati na kasi pumpe, šta biva ako ne stigne."
          : " Kupac nije ostavio e-mail, pa mu podsetnik pošalji porukom na telefon.")}
      </p>
      <div className="flex gap-2 flex-wrap">
        <button disabled={busy} onClick={() => run(true)} className="px-3 py-1.5 text-xs border rounded-sm bg-foreground text-background border-foreground disabled:opacity-50">
          {on
            ? order.paketomat_reminder_at || !order.customer_email ? "Sačuvaj paketomat" : "Sačuvaj i pošalji podsetnik"
            : order.customer_email ? "Označi i pošalji podsetnik" : "Označi"}
        </button>
        <button disabled={busy} onClick={() => { setEditing(false); setPoint(order.pickup_point || ""); }} className="px-3 py-1.5 text-xs border border-border rounded-sm">
          Odustani
        </button>
      </div>
    </div>
  );

  return (
    <div className="border-t border-border px-5 py-3 text-sm">
      {on ? (
        <>
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <div className="text-xs uppercase text-muted-foreground mb-1">Ide na paketomat</div>
              <div>{order.pickup_point || "Paketomat nije upisan"}</div>
              <div className="text-xs text-muted-foreground mt-1">
                {order.paketomat_reminder_at
                  ? `Podsetnik poslat ${new Date(order.paketomat_reminder_at).toLocaleString("sr-RS")}`
                  : order.customer_email ? "Podsetnik još nije poslat" : "Kupac nema e-mail, podsetnik ide samo porukom na telefon"}
              </div>
            </div>
            {!editing && (
              <div className="flex gap-2 flex-wrap">
                {order.customer_email && (
                  <button disabled={busy} onClick={() => run(true, Boolean(order.paketomat_reminder_at))} className="px-3 py-1.5 text-xs border border-border rounded-sm disabled:opacity-50">
                    {order.paketomat_reminder_at ? "Pošalji podsetnik ponovo" : "Pošalji podsetnik"}
                  </button>
                )}
                <button disabled={busy} onClick={() => setEditing(true)} className="px-3 py-1.5 text-xs border border-border rounded-sm">Promeni paketomat</button>
                <button disabled={busy} onClick={() => run(false)} className="px-3 py-1.5 text-xs border border-border rounded-sm disabled:opacity-50">Vrati na kurira</button>
              </div>
            )}
          </div>
          {editing && form}
        </>
      ) : editing ? (
        <>
          <div className="text-xs uppercase text-muted-foreground">Ide na paketomat</div>
          {form}
        </>
      ) : (
        <button onClick={() => setEditing(true)} className="px-3 py-1.5 text-xs border border-border rounded-sm">
          Ide na paketomat
        </button>
      )}
      {msg && <p className="mt-2 text-xs">{msg}</p>}
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending: "bg-secondary text-muted-foreground",
    approved: "bg-accent text-accent-foreground",
    rejected: "bg-destructive text-destructive-foreground",
  };
  return <span className={`px-2 py-0.5 text-[10px] uppercase tracking-wider rounded-sm font-semibold ${map[status] || "bg-secondary"}`}>{status}</span>;
}
function CustomerOrderStatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending: "bg-secondary text-muted-foreground",
    confirmed: "bg-accent/20 text-accent",
    shipped: "bg-foreground text-background",
    delivered: "bg-accent text-accent-foreground",
    cancelled: "bg-destructive/20 text-destructive",
  };
  return <span className={`px-2 py-0.5 text-[10px] uppercase tracking-wider rounded-sm font-semibold ${map[status] || "bg-secondary"}`}>{status}</span>;
}
function OrderStatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    submitted: "bg-accent/20 text-accent",
    confirmed: "bg-accent text-accent-foreground",
    shipped: "bg-foreground text-background",
    cancelled: "bg-destructive/20 text-destructive",
  };
  return <span className={`px-2 py-0.5 text-[10px] uppercase tracking-wider rounded-sm font-semibold ${map[status] || "bg-secondary"}`}>{status}</span>;
}

// =========================================================================
// PRODUCTS TAB
// =========================================================================

function stripStock(p: AdminProduct) {
  // Return only fields accepted by upsertProduct (omit stock + empty id).
  const { stock, ...rest } = p;
  const out: any = { ...rest };
  if (!out.id) delete out.id;
  out.wholesale = Number(out.wholesale) || 0;
  out.retail = Number(out.retail) || 0;
  out.moq = Number(out.moq) || 0;
  out.sort_order = Number(out.sort_order) || 0;
  out.sizes = (out.sizes || []).map((s: string) => s.trim()).filter(Boolean);
  const toSlug = (v: string) => (v || "").toLowerCase().replace(/đ/g, "dj").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  out.slug = toSlug(out.slug) || toSlug(out.name) || `artikal-${Date.now().toString().slice(-6)}`;
  if (!String(out.sku || "").trim()) out.sku = `EX-${String(out.category || "xx").slice(0, 2).toUpperCase()}-${Date.now().toString().slice(-4)}`;
  return out;
}

function ProductsTab({
  products, editing, setEditing, onSave, onDelete,
}: {
  products: AdminProduct[];
  editing: AdminProduct | null;
  setEditing: (p: AdminProduct | null) => void;
  onSave: (p: AdminProduct, stock: { size: string; quantity: number }[]) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  if (editing) {
    return <ProductForm initial={editing} onCancel={() => setEditing(null)} onSave={onSave} />;
  }
  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <div>
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Katalog</div>
          <div className="text-lg font-semibold">{products.length} artikala</div>
        </div>
        <button onClick={() => setEditing({ ...EMPTY })} className="btn-primary text-sm px-4 py-2 inline-flex items-center gap-2">
          <Plus className="w-4 h-4" /> Novi artikal
        </button>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {products.map((p) => (
          <div key={p.id} className="border border-border rounded-sm bg-card overflow-hidden">
            <div className="aspect-[4/5] bg-secondary relative">
              {p.image_url
                ? <ProductThumb path={p.image_url} alt={p.name} />
                : <div className="w-full h-full grid place-items-center text-muted-foreground text-xs uppercase tracking-wider">bez slike</div>}
              {!p.active && <span className="absolute top-2 left-2 bg-foreground text-background text-[10px] px-2 py-0.5 uppercase tracking-wider">draft</span>}
            </div>
            <div className="p-4">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{p.category} · {p.fit}</div>
              <div className="font-semibold mt-1">{p.name}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{p.sku} · €{Number(p.wholesale).toFixed(2)} · MOQ {p.moq}</div>
              <div className="text-xs mt-1 tabular-nums">
                {Number(p.retail).toLocaleString("sr-RS")} din
                {(() => {
                  const sale = saleInfo(p);
                  if (sale) return <span className="ml-2 font-semibold" style={{ color: "var(--exit-sale)" }}>−{sale.pct}% (prethodna {Number(sale.reference).toLocaleString("sr-RS")} din)</span>;
                  if (p.on_sale) return <span className="ml-2 text-muted-foreground">sniženje čeka nižu cenu</span>;
                  return null;
                })()}
              </div>
              <div className="flex gap-2 mt-3">
                <button onClick={() => setEditing(p)} className="btn-outline text-xs px-3 py-1.5 inline-flex items-center gap-1"><Pencil className="w-3 h-3" /> Uredi</button>
                <button onClick={() => onDelete(p.id)} className="btn-outline text-xs px-3 py-1.5 inline-flex items-center gap-1 text-destructive border-destructive/40"><Trash2 className="w-3 h-3" /> Obriši</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Sniženje po zakonu (Zakon o trgovini, čl. 37): prethodnu cenu i početak upisuje baza, ovde se
 * samo objašnjava šta će se videti na sajtu. Vidi supabase/migrations/20261215090000_snizenje_po_zakonu.sql.
 */
function SaleStatus({ p }: { p: AdminProduct }) {
  const date = (iso: string) => new Date(iso).toLocaleDateString("sr-RS", { day: "numeric", month: "numeric", year: "numeric" });
  const din = (n: number) => `${Math.round(Number(n)).toLocaleString("sr-RS")} din`;
  const sale = saleInfo(p);
  const started = p.on_sale && p.sale_started_at && p.sale_reference_price;
  let status: string;
  if (sale && p.sale_started_at) {
    const ends = new Date(Date.parse(p.sale_started_at) + SALE_MAX_DAYS * 86_400_000).toISOString();
    status = `Na sajtu: −${sale.pct}%, precrtana prethodna cena ${din(sale.reference)}. Počelo ${date(p.sale_started_at)}, znak se gasi najkasnije ${date(ends)}.`;
  } else if (started) {
    status = `Sniženje je počelo ${date(p.sale_started_at!)} (prethodna cena ${din(Number(p.sale_reference_price))}), ali se znak sada ne vidi: MPC nije niža od prethodne cene ili je prošlo ${SALE_MAX_DAYS} dana.`;
  } else if (p.on_sale) {
    status = `Znak se još ne vidi: upiši nižu MPC (najniže ${din(MIN_PRICE)}) i sačuvaj. Ako je model kraće od 15 dana u ponudi ili je u poslednjih 30 dana već prodavan po toj ili nižoj ceni, sniženje ne može da se prikaže.`;
  } else if (Number(p.retail) <= MIN_PRICE) {
    status = `Ovaj model ne može na sniženje: MPC je već najniža dozvoljena (${din(MIN_PRICE)}).`;
  } else {
    status = `Za sniženje: štikliraj i u istom čuvanju upiši nižu MPC, najniže ${din(MIN_PRICE)}. Sajt sam upisuje prethodnu cenu (najnižu po kojoj je model prodavan u poslednjih 30 dana) i procenat. Znak se gasi posle 60 dana ili kad vratiš cenu.`;
  }
  return <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{status}</p>;
}

function ProductThumb({ path, alt }: { path: string; alt: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancel = false;
    (async () => {
      const resolved = await resolveImage(path);
      if (!cancel) setUrl(resolved);
    })();
    return () => { cancel = true; };
  }, [path]);
  if (!url) return <div className="w-full h-full bg-secondary animate-pulse" />;
  return <img src={url} alt={alt} className="w-full h-full object-cover" />;
}

async function resolveImage(path: string): Promise<string | null> {
  if (/^https?:\/\//i.test(path) || path.startsWith("/")) return path;
  const { data } = await supabase.storage.from("product-images").createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

function ProductForm({
  initial, onCancel, onSave,
}: {
  initial: AdminProduct;
  onCancel: () => void;
  onSave: (p: AdminProduct, stock: { size: string; quantity: number }[]) => Promise<void>;
}) {
  const [p, setP] = useState<AdminProduct>({ ...initial, sizes: [...(initial.sizes || [])] });
  const [stockDraft, setStockDraft] = useState<Record<string, number>>({ ...(initial.stock || {}) });
  const [inseamDraft, setInseamDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(initial.inseam_cm || {}).map(([size, cm]) => [size, String(cm).replace(".", ",")])),
  );
  const [inseamAll, setInseamAll] = useState("");
  const [heightDraft, setHeightDraft] = useState(initial.model_height_cm ? String(initial.model_height_cm) : "");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const aiFill = useServerFn(aiFillProduct);
  const runAi = async () => {
    if (!p.name.trim()) { setErr("Prvo upiši naziv proizvoda."); return; }
    setErr(null); setAiBusy(true);
    try {
      const r = await aiFill({ data: { name: p.name, imagePath: p.image_url } });
      setP((s) => {
        const slug = s.slug || s.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "dj").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        const sku = s.sku || `EX-${r.category.slice(0, 2).toUpperCase()}-${Date.now().toString().slice(-4)}`;
        return { ...s, ...r, slug, sku, retail: s.retail || 5990, sizes: [...STD_SIZES] };
      });
      setStockDraft(Object.fromEntries(STD_SIZES.map((sz) => [sz, 100])));
    } catch (e: any) { setErr(e.message || "AI greška"); }
    finally { setAiBusy(false); }
  };

  const set = <K extends keyof AdminProduct>(k: K, v: AdminProduct[K]) => setP((s) => ({ ...s, [k]: v }));

  const handleUpload = async (files: File[]) => {
    setErr(null);
    setUploading(true);
    try {
      const { compressToWebP } = await import("@/lib/image-compress");
      const paths: string[] = [];
      for (const file of files) {
        const { blob, ext, type } = await compressToWebP(file, { maxEdge: 1800, quality: 0.82 });
        const path = `products/${p.slug || "untitled"}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
        const { error } = await supabase.storage.from("product-images").upload(path, blob, {
          cacheControl: "31536000", upsert: true, contentType: type,
        });
        if (error) throw error;
        paths.push(path);
        warmImageVariants(path, "p");
      }
      setP((s) => {
        const all = [...(s.image_url ? [s.image_url] : []), ...(s.gallery || []), ...paths];
        return { ...s, image_url: all[0] ?? null, gallery: all.slice(1) };
      });
    } catch (e: any) {
      setErr(e.message || "Upload nije uspio");
    } finally {
      setUploading(false);
    }
  };

  const images = [...(p.image_url ? [p.image_url] : []), ...(p.gallery || [])];
  const setImages = (list: string[]) => setP((s) => ({ ...s, image_url: list[0] ?? null, gallery: list.slice(1) }));
  const moveImage = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= images.length) return;
    const l = [...images];
    [l[i], l[j]] = [l[j], l[i]];
    setImages(l);
  };

  const submit = async () => {
    setErr(null);
    const floor = priceFloorError(Number(p.retail));
    if (floor) { setErr(floor); return; }
    const introError = introInputError({
      retail: Number(p.retail),
      intro_regular_price: p.intro_regular_price ?? null,
      intro_until: p.intro_until ?? null,
      created_at: p.created_at ?? null,
      on_sale: p.on_sale,
    });
    if (introError) { setErr(introError); return; }
    const inseam = parseInseamDraft(inseamDraft, p.sizes);
    if (inseam.error) { setErr(inseam.error); return; }
    const height = heightDraft.trim() ? Number(heightDraft.trim()) : null;
    if (height != null && !(Number.isInteger(height) && height >= 140 && height <= 220)) {
      setErr("Visina modela: upiši cm između 140 i 220, ili ostavi prazno.");
      return;
    }
    setSaving(true);
    try {
      const entries = Object.entries(stockDraft).map(([size, quantity]) => ({ size, quantity: Number(quantity) || 0 }));
      await onSave({ ...p, inseam_cm: inseam.value, model_height_cm: height }, entries);
    } catch (e: any) {
      setErr(e.message || "Greška pri snimanju");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="border border-border bg-card rounded-sm">
      <div className="border-b border-border px-5 py-4 flex items-center justify-between">
        <div>
          <div className="text-xs uppercase tracking-wider text-muted-foreground">{p.id ? "Uredi" : "Novi"} artikal</div>
          <div className="font-semibold text-lg">{p.name || "—"}</div>
        </div>
        <button onClick={onCancel} className="btn-outline text-xs px-3 py-1.5">Nazad</button>
      </div>

      <div className="grid md:grid-cols-[280px_1fr] gap-6 p-5">
        {/* Images */}
        <div>
          <Label>Slike proizvoda ({images.length})</Label>
          <div className="aspect-[4/5] bg-secondary border border-border mt-2 grid place-items-center relative overflow-hidden">
            {images[0]
              ? <ProductThumb path={images[0]} alt={p.name} />
              : <span className="text-xs text-muted-foreground uppercase tracking-wider">bez slike</span>}
            {images[0] && <span className="absolute left-2 top-2 bg-background px-2 py-0.5 text-[10px] uppercase tracking-wider">Glavna</span>}
          </div>
          {images.length > 1 && (
            <div className="grid grid-cols-3 gap-2 mt-2">
              {images.map((img, i) => (
                <div key={img} className="relative">
                  <div className="aspect-[4/5] bg-secondary border border-border overflow-hidden">
                    <ProductThumb path={img} alt={`${p.name} ${i + 1}`} />
                  </div>
                  <div className="flex justify-between text-[11px] mt-1">
                    <button type="button" onClick={() => moveImage(i, -1)} disabled={i === 0} className="px-1 disabled:opacity-30" aria-label="Pomeri levo">←</button>
                    <button type="button" onClick={() => setImages(images.filter((_, k) => k !== i))} className="px-1 text-muted-foreground underline">ukloni</button>
                    <button type="button" onClick={() => moveImage(i, 1)} disabled={i === images.length - 1} className="px-1 disabled:opacity-30" aria-label="Pomeri desno">→</button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <label className="btn-outline mt-3 w-full inline-flex items-center justify-center gap-2 text-xs px-3 py-2 cursor-pointer">
            <Upload className="w-3 h-3" /> {uploading ? "Šaljem…" : "Dodaj slike"}
            <input type="file" accept="image/*" multiple className="hidden" disabled={uploading}
              onChange={(e) => { const f = Array.from(e.target.files || []); if (f.length) handleUpload(f); e.target.value = ""; }} />
          </label>
          {images.length === 1 && (
            <button type="button" onClick={() => setImages([])} className="text-xs text-muted-foreground underline mt-2">ukloni sliku</button>
          )}
          <p className="text-[11px] text-muted-foreground mt-2">Možeš izabrati više slika odjednom. Prva je glavna.</p>
        </div>

        {/* Form fields */}
        <div className="space-y-4">
          <div className="border border-border bg-secondary/50 p-3 flex flex-col sm:flex-row sm:items-center gap-3">
            <p className="text-xs text-muted-foreground flex-1">Dodaj sliku i upiši naziv, pa klikni — AI popunjava kategoriju, fit, boju, materijal, težinu i opis. Proveri pre snimanja.</p>
            <button type="button" onClick={runAi} disabled={aiBusy || uploading} className="btn-primary text-xs px-4 py-2 disabled:opacity-50">
              {aiBusy ? "AI popunjava…" : "✦ Popuni automatski"}
            </button>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Naziv" v={p.name} onChange={(v) => set("name", v)} />
            <Field label="SKU" v={p.sku} onChange={(v) => set("sku", v)} />
            <Field label="Slug (URL)" v={p.slug} onChange={(v) => set("slug", v.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} />
            <Field label="Boja" v={p.color} onChange={(v) => set("color", v)} />
            <Select label="Kategorija" v={p.category} options={["jeans","chino","cargo"]} onChange={(v) => set("category", v as any)} />
            <Select label="Fit" v={p.fit} options={["Slim","Regular Slim","Relaxed","Bootcut","Flare","Cargo","Cropped"]} onChange={(v) => set("fit", v as any)} />
            <Field label="Materijal" v={p.fabric} onChange={(v) => set("fabric", v)} />
            <Field label="Težina (oz)" v={p.weight} onChange={(v) => set("weight", v)} />
            <Field label="Rok isporuke" v={p.delivery} onChange={(v) => set("delivery", v)} />
            <Field label="Sort order" v={String(p.sort_order)} onChange={(v) => set("sort_order", Number(v) || 0)} />
            <Field label="Veleprodaja (€)" v={String(p.wholesale)} onChange={(v) => set("wholesale", Number(v) || 0)} />
            <Field label="MPC (din)" v={String(p.retail)} onChange={(v) => set("retail", Number(v) || 0)} />
            <Field label="MOQ (kom)" v={String(p.moq)} onChange={(v) => set("moq", Number(v) || 0)} />
            <div className="flex items-end">
              <label className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={p.active} onChange={(e) => set("active", e.target.checked)} />
                Vidljivo u katalogu
              </label>
            </div>
            <div className="sm:col-span-2 border border-border p-3">
              <label className="inline-flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={!!p.on_sale} onChange={(e) => set("on_sale", e.target.checked)} />
                Na sniženju
              </label>
              <SaleStatus p={p} />
            </div>
            <div className="sm:col-span-2 border border-border p-3">
              <label className="inline-flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={p.bundle_offer !== false}
                  onChange={(e) => set("bundle_offer", e.target.checked)}
                />
                Učestvuje u paketima EXIT DUO / EXIT TRIO
              </label>
              <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                2 para po izboru: 990 din manje nego zasebno; 3 para: 2.980 din manje. Cena paketa se obračunava sama u korpi i na kasi.
              </p>
            </div>
            <div className="sm:col-span-2 border border-border p-3">
              <div className="text-sm font-medium">Uvodna cena novog modela</div>
              <div className="mt-2 grid sm:grid-cols-2 gap-3">
                <div>
                  <Label>Redovna cena posle uvodnog perioda (din)</Label>
                  <input
                    type="number"
                    className="input mt-1 w-full"
                    value={p.intro_regular_price ?? ""}
                    onChange={(e) => set("intro_regular_price", e.target.value === "" ? null : Number(e.target.value))}
                  />
                </div>
                <div>
                  <Label>Uvodna cena važi do (uključujući taj dan)</Label>
                  <input
                    type="date"
                    className="input mt-1 w-full"
                    value={p.intro_until ?? ""}
                    onChange={(e) => set("intro_until", e.target.value || null)}
                  />
                </div>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                Samo za nov model, najduže {INTRO_MAX_DAYS} dana od dodavanja u katalog (za ovaj model do {dateLabel(introLastDay(p.created_at))}). Na sajtu uz MPC piše „Uvodna cena“, datum i redovna cena koja sledi, bez precrtavanja. Sutradan po isteku sajt sam podiže MPC na redovnu cenu, da tvrdnja bude istinita. Oba polja prazna: bez uvodne cene.
              </p>
            </div>
          </div>

          <div>
            <Label>Veličine (zarez razdvojeno)</Label>
            <input
              className="input mt-1 w-full"
              value={p.sizes.join(",")}
              onChange={(e) => set("sizes", e.target.value.split(",").map((s) => s.trim()).filter(Boolean))}
            />
          </div>

          <div>
            <Label>Opis</Label>
            <textarea
              className="input mt-1 w-full min-h-[100px]"
              value={p.description || ""}
              onChange={(e) => set("description", e.target.value)}
            />
          </div>

          <div>
            <Label>Zalihe po veličini</Label>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mt-2">
              {p.sizes.map((s) => (
                <div key={s} className="border border-border p-2 text-center">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{s}</div>
                  <input
                    type="number" min={0}
                    value={stockDraft[s] ?? 0}
                    onChange={(e) => setStockDraft({ ...stockDraft, [s]: Number(e.target.value) || 0 })}
                    className="w-full text-center bg-transparent tabular-nums font-semibold mt-1 outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <Label>Dužina nogavice po broju (cm)</Label>
            <p className="text-[11px] text-muted-foreground mt-1">
              Meri se po unutrašnjem šavu, od međunožja do dna nogavice. Prikazuje se na strani modela ispod izbora broja; prazno polje se ne prikazuje.
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mt-2">
              {p.sizes.map((s) => (
                <div key={s} className="border border-border p-2 text-center">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{s}</div>
                  <input
                    inputMode="decimal"
                    placeholder="—"
                    aria-label={`Dužina nogavice za broj ${s}, cm`}
                    value={inseamDraft[s] ?? ""}
                    onChange={(e) => setInseamDraft({ ...inseamDraft, [s]: e.target.value })}
                    className="w-full text-center bg-transparent tabular-nums font-semibold mt-1 outline-none"
                  />
                </div>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input
                className="input w-28"
                inputMode="decimal"
                placeholder="npr. 84"
                aria-label="Ista dužina za sve brojeve, cm"
                value={inseamAll}
                onChange={(e) => setInseamAll(e.target.value)}
              />
              <button
                type="button"
                className="btn-outline text-xs px-3 py-2"
                disabled={!inseamAll.trim()}
                onClick={() => setInseamDraft(Object.fromEntries(p.sizes.map((s) => [s, inseamAll.trim()])))}
              >
                Ista za sve brojeve
              </button>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Visina modela na fotografijama (cm)</Label>
              <input
                className="input mt-1 w-full"
                inputMode="numeric"
                placeholder="prazno = bez natpisa"
                value={heightDraft}
                onChange={(e) => setHeightDraft(e.target.value.replace(/\D/g, "").slice(0, 3))}
              />
              <p className="text-[11px] text-muted-foreground mt-1">Ispod fotografija piše: „Model na fotografijama je visok … cm.“</p>
            </div>
          </div>

          {err && <div className="text-sm text-destructive border-l-2 border-destructive pl-3">{err}</div>}

          <div className="flex gap-2 pt-2">
            <button onClick={submit} disabled={saving} className="btn-primary px-5 py-2 text-sm">
              {saving ? "Snimam…" : "Snimi artikal"}
            </button>
            <button onClick={onCancel} className="btn-outline px-5 py-2 text-sm">Odustani</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{children}</div>;
}
function Field({ label, v, onChange }: { label: string; v: string; onChange: (v: string) => void }) {
  return (
    <div>
      <Label>{label}</Label>
      <input className="input mt-1 w-full" value={v} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
function Select({ label, v, options, onChange }: { label: string; v: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <div>
      <Label>{label}</Label>
      <select className="input mt-1 w-full" value={v} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );
}

// =========================================================================
// HOME ASSETS TAB
// =========================================================================

const HOME_SLOTS: { key: HomeAssetKey; title: string; desc: string; ratio: string }[] = [
  { key: "hero", title: "Hero (naslovna — bento)", desc: "Glavna slika u editorial bento sekciji početne strane.", ratio: "aspect-[4/5]" },
  { key: "hero_texture", title: "Hero pozadina (denim tekstura)", desc: "Denim tekstura iza velikog naslova na vrhu početne.", ratio: "aspect-[16/9]" },
  { key: "lookbook", title: "Lookbook tile", desc: "Slika u lookbook plocici na početnoj.", ratio: "aspect-[4/5]" },
  { key: "workshop", title: "Atelier / Radionica", desc: "Slika u 'Atelier' sekciji.", ratio: "aspect-[4/5]" },
  { key: "category_jeans", title: "Kategorija — Farmerke", desc: "Tile za kategoriju farmerki.", ratio: "aspect-[4/5]" },
  { key: "category_chino", title: "Kategorija — Chino", desc: "Tile za kategoriju chino.", ratio: "aspect-[4/5]" },
  { key: "category_cargo", title: "Kategorija — Cargo", desc: "Tile za kategoriju cargo.", ratio: "aspect-[4/5]" },
  { key: "logo", title: "Logo (navbar / footer)", desc: "PNG logo — koristi se u navigaciji i footeru.", ratio: "aspect-[3/1]" },
  { key: "seal", title: "Brand pečat (chevron)", desc: "Watermark/pečat koji se koristi po sajtu.", ratio: "aspect-square" },
  { key: "page_proizvodnja", title: "Stranica — Proizvodnja", desc: "Velika slika radionice na /proizvodnja stranici.", ratio: "aspect-[4/3]" },
];

function HomeAssetsTab({
  assets, onSave, onDelete,
}: {
  assets: Record<string, { url: string; alt: string | null; signed: string }>;
  onSave: (key: HomeAssetKey, url: string, alt: string | null) => Promise<void>;
  onDelete: (key: HomeAssetKey) => Promise<void>;
}) {
  return (
    <div>
      <div className="mb-6">
        <div className="text-xs uppercase tracking-wider text-muted-foreground">Vizuali početne strane</div>
        <div className="text-lg font-semibold">{HOME_SLOTS.length} slotova · uploaduj ili zalijepi URL</div>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {HOME_SLOTS.map((slot) => (
          <HomeAssetCard
            key={slot.key}
            slot={slot}
            current={assets[slot.key]}
            onSave={(url, alt) => onSave(slot.key, url, alt)}
            onDelete={() => onDelete(slot.key)}
          />
        ))}
      </div>
    </div>
  );
}

function HomeAssetCard({
  slot, current, onSave, onDelete,
}: {
  slot: { key: HomeAssetKey; title: string; desc: string; ratio: string };
  current?: { url: string; alt: string | null; signed: string };
  onSave: (url: string, alt: string | null) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [altText, setAltText] = useState(current?.alt || "");

  useEffect(() => { setAltText(current?.alt || ""); }, [current?.alt]);

  const handleFile = async (file: File) => {
    setErr(null); setUploading(true);
    try {
      const { compressToWebP } = await import("@/lib/image-compress");
      const { blob, ext, type } = await compressToWebP(file, { maxEdge: 2400, quality: 0.82 });
      const path = `home/${slot.key}-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("site-assets").upload(path, blob, {
        cacheControl: "31536000", upsert: true, contentType: type,
      });
      if (error) throw error;
      warmImageVariants(path, "s");
      await onSave(path, altText || null);
    } catch (e: any) {
      setErr(e.message || "Upload nije uspio");
    } finally {
      setUploading(false);
    }
  };

  const saveAlt = async () => {
    if (!current) return;
    setSaving(true); setErr(null);
    try { await onSave(current.url, altText || null); }
    catch (e: any) { setErr(e.message || "Greška"); }
    finally { setSaving(false); }
  };

  return (
    <div className="border border-border rounded-sm bg-card overflow-hidden">
      <div className={`${slot.ratio} bg-secondary relative`}>
        {current?.signed
          ? <img src={current.signed} alt={current.alt || slot.title} className="w-full h-full object-cover" />
          : <div className="w-full h-full grid place-items-center text-xs text-muted-foreground uppercase tracking-wider">default (bundled)</div>}
      </div>
      <div className="p-4">
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground mono">{slot.key}</div>
        <div className="font-semibold mt-0.5">{slot.title}</div>
        <div className="text-xs text-muted-foreground mt-1">{slot.desc}</div>

        <div className="mt-3">
          <Label>Alt tekst (SEO)</Label>
          <input
            className="input mt-1 w-full text-sm"
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
            placeholder="kratak opis slike"
          />
        </div>

        {err && <div className="text-xs text-destructive mt-2">{err}</div>}

        <div className="flex flex-wrap gap-2 mt-3">
          <label className="btn-primary text-xs px-3 py-2 inline-flex items-center gap-2 cursor-pointer">
            <Upload className="w-3 h-3" /> {uploading ? "Šaljem…" : (current ? "Zamijeni" : "Uploaduj")}
            <input type="file" accept="image/*" className="hidden" disabled={uploading}
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
          </label>
          {current && (
            <>
              <button onClick={saveAlt} disabled={saving} className="btn-outline text-xs px-3 py-2">
                {saving ? "Snimam…" : "Snimi alt"}
              </button>
              <button onClick={onDelete} className="btn-outline text-xs px-3 py-2 text-destructive border-destructive/40 inline-flex items-center gap-1">
                <Trash2 className="w-3 h-3" /> Vrati default
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

