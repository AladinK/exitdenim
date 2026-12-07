import type React from "react";
import { createFileRoute, useParams, Link, notFound } from "@tanstack/react-router";
import { Download, ChevronLeft } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Gallery } from "@/components/ProductGallery";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Layout } from "@/components/Layout";
import { SizeMatrix } from "@/components/SizeMatrix";
import { ProductCard } from "@/components/ProductCard";
import { AddToCart } from "@/components/AddToCart";
import { getMyProfile } from "@/lib/orders.functions";
import { generateLineSheet } from "@/lib/line-sheet.functions";
import { productResultQuery, productsQuery } from "@/lib/product-queries";
import { markTemporarilyUnavailable } from "@/lib/http-status";
import { CatalogUnavailable } from "@/components/CatalogUnavailable";
import { euro, useWholesalePrice } from "@/hooks/useWholesale";
import { ecommerce, itemFromProduct } from "@/lib/analytics";
import { useAuth } from "@/hooks/useAuth";
import { oldPrice, DISCOUNT_PCT } from "@/lib/pricing";
import { productAlt, productKind, fitPath, categoryLink } from "@/lib/seo-labels";
import { B2BSpecs } from "@/components/B2BSpecs";
import { productBreadcrumbSchema, productSchema } from "@/lib/product-schema";
import { absoluteUrl, GALLERY_SIZES, GALLERY_WIDTHS, imageSrcSet } from "@/lib/image-urls";
import { BRAND } from "@/lib/brand";
import { fitGuidance } from "@/lib/fit-guidance";
import { SIZE_EXCHANGE_TEXT } from "@/lib/brand";
import { inseamSummary, inseamTable, modelCaption } from "@/lib/inseam";

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const Route = createFileRoute("/proizvod/$slug")({
  loader: async ({ params, context }) => {
    const result = await context.queryClient.ensureQueryData(productResultQuery(params.slug));
    const product = result.product;
    if (!product) {
      // Baza ne odgovara: to nije 404, nego privremeni zastoj (503) sa obaveštenjem.
      if (result.state === "down") {
        markTemporarilyUnavailable();
        return { product: null };
      }
      throw notFound();
    }
    // Related products load in the background; never block first paint.
    context.queryClient.prefetchQuery(productsQuery());
    return { product };
  },
  head: ({ params, loaderData }) => {
    const p = loaderData?.product;
    const name = p?.name ?? params.slug.split("-").map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join(" ");
    const kind = p ? productKind(p) : "muške pantalone";
    const kindCap = kind.charAt(0).toUpperCase() + kind.slice(1);
    const fitTxt = p?.fit && p.fit !== "Cargo" ? ` ${p.fit}` : "";
    const full = `${kindCap}${fitTxt} — ${name} | EXIT`;
    const title = full.length <= 65 ? full : `${name} — ${kind} | EXIT`;
    const desc = p
      ? `${kindCap}${fitTxt ? ` u${fitTxt} kroju` : ""}, ${String(p.color ?? "").toLowerCase()}${p.fabric ? `, ${p.fabric}` : ""}. ${Number(p.retail).toLocaleString("sr-RS")} din, besplatna dostava i plaćanje pouzećem po Srbiji.`.replace(", ,", ",").slice(0, 160)
      : `${name} — muške pantalone EXIT Denim.`;
    const url = `https://www.exit.fashion/proizvod/${params.slug}`;
    const img = absoluteUrl(p?.image_url, BRAND.url);
    const category = p ? categoryLink(p) : null;
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "product" },
        { property: "og:url", content: url },
        { name: "twitter:card", content: "summary_large_image" },
        ...(img ? [{ property: "og:image", content: img }, { name: "twitter:image", content: img }] : []),
      ],
      links: [
        { rel: "canonical", href: url },
        // Ista adresa koju galerija učitava prvu (sa srcset-om kad postoje smanjene verzije),
        // da se fotografija ne preuzima dvaput.
        ...(img && p?.image_url
          ? [
              {
                rel: "preload",
                as: "image",
                href: p.image_url,
                fetchPriority: "high",
                ...(imageSrcSet(p.image_url, GALLERY_WIDTHS)
                  ? { imageSrcSet: imageSrcSet(p.image_url, GALLERY_WIDTHS), imageSizes: GALLERY_SIZES }
                  : {}),
              } as const,
            ]
          : []),
      ],
      scripts: p
        ? [
            {
              type: "application/ld+json",
              children: JSON.stringify(productSchema(p, url)),
            },
            {
              type: "application/ld+json",
              children: JSON.stringify(
                productBreadcrumbSchema([
                  { name: "Početna", path: "/" },
                  ...(category
                    ? [{ name: capitalize(category.label.replace(/^Sve /, "")), path: category.to }]
                    : []),
                  { name: p.name, path: `/proizvod/${params.slug}` },
                ]),
              ),
            },
          ]
        : [],
    };
  },
  notFoundComponent: () => (
    <Layout>
      <div className="container-x py-32 text-center">
        <div className="eyebrow">404</div>
        <h1 className="text-5xl mt-4">Artikal nije pronađen</h1>
        <Link to="/katalog" className="btn-outline mt-8 inline-flex">Nazad na katalog</Link>
      </div>
    </Layout>
  ),
  errorComponent: () => (
    <Layout><div className="container-x py-32 text-center">Greška pri učitavanju artikla.</div></Layout>
  ),
  component: ProductDetail,
});

function ProductDetail() {
  const { slug } = useParams({ from: "/proizvod/$slug" });
  const { data: result } = useSuspenseQuery(productResultQuery(slug));
  const product = result.product;
  const { data: all = [] } = useQuery(productsQuery());
  const fetchProfile = useServerFn(getMyProfile);
  const { user } = useAuth();
  const [approved, setApproved] = useState(false);
  const wholesale = useWholesalePrice(product?.id ?? "", approved) ?? product?.wholesale;

  const related = useMemo(() => {
    if (!product) return [];
    const same = all.filter((x) => x.id !== product.id && x.category === product.category);
    const rest = all.filter((x) => x.id !== product.id && x.category !== product.category && x.fit === product.fit);
    return [...same, ...rest].slice(0, 4);
  }, [all, product]);

  useEffect(() => {
    if (product) ecommerce.viewItem(itemFromProduct(product));
  }, [product?.id]); // eslint-disable-line
  useEffect(() => {
    if (user) fetchProfile({}).then((r) => setApproved(r.profile?.status === "approved"));
  }, [user]); // eslint-disable-line

  if (!product) {
    if (result.state === "down") {
      return (
        <Layout>
          <div className="container-x py-16 md:py-24">
            <CatalogUnavailable title="Artikal se trenutno ne učitava" />
          </div>
        </Layout>
      );
    }
    throw notFound();
  }

  const inseamText = inseamSummary(inseamTable(product.inseam_cm, product.sizes));

  return (
    <Layout>
      <div className="container-x pt-10">
        <Link to="/katalog" className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 transition-colors">
          <ChevronLeft className="w-3.5 h-3.5" /> Nazad na katalog
        </Link>

      </div>

      {/* Kolona na telefonu je minmax(0, 1fr), a obe kolone imaju min-w-0: sadržaj (npr. traka
          sa 11 sličica) više ne može da raširi stranu preko ekrana, što je na telefonu uvećavalo
          i pomeralo glavnu fotografiju udesno. */}
      <section className="exit-product-detail md:container-x pt-3 md:py-8 pb-10 grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12 gap-6 lg:gap-16">
        {/* Gallery */}
        <div className="min-w-0 lg:col-span-7">
          <Gallery
            images={[product.image_url, ...(((product as any).gallery as string[]) || [])].filter(Boolean) as string[]}
            alt={productAlt(product)}
            sku={product.sku}
            fit={product.fit}
            caption={modelCaption(product.model_height_cm)}
          />
        </div>

        {/* Info Panel */}
        <div className="min-w-0 px-5 md:px-0 lg:col-span-5 lg:sticky lg:top-28 lg:self-start">
          <div className="text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
            {product.category} · {product.fit} fit
          </div>
          <h1 className="mt-2 text-[clamp(1.75rem,3.5vw,2.75rem)] leading-[1.05]">{product.name}</h1>
          <div className="mt-1.5 text-sm text-muted-foreground">{product.color}</div>

          <div className="mt-4 flex items-end justify-between gap-6">
            <div className="text-3xl font-semibold tabular-nums">
              {Number(product.retail).toLocaleString("sr-RS")} <span className="text-base font-normal text-muted-foreground">RSD</span>{product.on_sale && (<><span className="ml-2 text-[0.6em] text-muted-foreground line-through">{oldPrice(Number(product.retail)).toLocaleString("sr-RS")}</span> <span className="ml-2 text-xs font-semibold text-primary">−{DISCOUNT_PCT}%</span></>)}
            </div>
            {approved && (
              <div className="text-right">
                <div className="eyebrow">B2B</div>
                <div className="text-2xl mt-1 tabular-nums text-accent">{euro(wholesale)}</div>
              </div>
            )}
          </div>

          <FreeShippingBanner />

          <div className="mt-5">
            <AddToCart product={product} />
          </div>

          <div className="mt-6 border-t border-border">
            <Section title="Opis" open>
              <p className="leading-relaxed text-foreground/80">{product.description}</p>
            </Section>
            {fitGuidance(product.fit) && (
              <Section title="Kome odgovara ovaj kroj">
                <p className="leading-relaxed text-foreground/80">{fitGuidance(product.fit)}</p>
                <Link to="/vodic-za-farmerke" hash="krojevi" className="mt-3 inline-block underline underline-offset-4">Uporedite krojeve i proverite mere pre poručivanja</Link>
              </Section>
            )}
            <Section title="Detalji i materijal">
              <dl className="grid grid-cols-2 gap-4">
                <Spec label="Kroj" value={`${product.fit} fit`} />
                <Spec label="Sastav" value={product.fabric} />
                <Spec label="Težina" value={product.weight} />
                <Spec label="Šifra" value={product.sku} />
                {inseamText && <Spec label="Dužina nogavice" value={inseamText} />}
              </dl>
            </Section>
            <Section title="Ekološki pristup proizvodnji">
              <p className="leading-relaxed text-foreground/80">
                U EXIT proizvodnji koristimo inovativnu lasersku tehnologiju španske kompanije Jeanologia kao deo našeg ekološkog pristupa obradi denima.
              </p>
              <Link to="/proizvodnja" className="mt-3 inline-block underline underline-offset-4">Više o našoj proizvodnji</Link>
            </Section>
            <Section title="Slični modeli i saveti">
              <ul className="space-y-2 text-sm">
                {fitPath(product.fit) && fitPath(product.fit) !== categoryLink(product).to && (
                  <li><Link to={fitPath(product.fit) as any} className="underline underline-offset-4">Sve {product.fit} farmerke</Link></li>
                )}
                <li><Link to={categoryLink(product).to as any} className="underline underline-offset-4">{categoryLink(product).label}</Link></li>
                <li><Link to="/vodic-za-farmerke" hash="velicine" className="underline underline-offset-4">Kako izabrati veličinu i dužinu</Link></li>
                <li><Link to="/vodic-za-farmerke" hash="odrzavanje" className="underline underline-offset-4">Kako prati i održavati {productKind(product).replace("muške ", "")}</Link></li>
              </ul>
            </Section>
            <Section title="Dostava i plaćanje">
              <p className="leading-relaxed text-foreground/80">
                Plaćanje pouzećem pri preuzimanju paketa. Dostava je besplatna na sve porudžbine.
              </p>
              <p className="mt-3 leading-relaxed text-foreground/80">{SIZE_EXCHANGE_TEXT}</p>
            </Section>
          </div>

          {approved && (
            <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
              <Spec label="MOQ" value={`${product.moq} kom`} />
              <Spec label="Isporuka B2B" value={product.delivery} />
            </dl>
          )}

          {approved && (
            <div className="mt-8 flex flex-wrap gap-3">
              <LineSheetButton sku={product.sku} />
            </div>
          )}


          {approved && (
            <div className="mt-8">
              <B2BSpecs productId={product.id} sizes={product.sizes} />
            </div>
          )}

          {approved && (
            <div className="mt-10 border-t border-border pt-8">
              <div className="eyebrow mb-4">B2B veleprodaja — po veličinama</div>
              <SizeMatrix product={product} />
            </div>
          )}

        </div>
      </section>

      <section className="border-t border-border section-pad bg-secondary/50">
        <div className="container-x">
          <div className="eyebrow">Možda ti se svidi i</div>
          <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-x-5 gap-y-12">
            {related.length === 0 && [0,1,2,3].map((i) => <div key={i} className="aspect-[4/5] bg-secondary animate-pulse" />)}
            {related.map((p) => <ProductCard key={p.id} product={p} showB2B={approved} />)}
          </div>
        </div>
      </section>

    </Layout>
  );
}

function Section({ title, open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group border-b border-border">
      <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-[12px] font-semibold uppercase tracking-[0.16em]">
        {title}
        <span className="text-lg leading-none transition-transform group-open:rotate-45">+</span>
      </summary>
      <div className="pb-5 text-sm">{children}</div>
    </details>
  );
}

function Spec({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">{label}</dt>
      <dd className="mt-1.5 font-medium text-foreground">{value}</dd>
    </div>
  );
}

function LineSheetButton({ sku }: { sku: string }) {
  const generate = useServerFn(generateLineSheet);
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      const { pdfBase64 } = await generate({ data: { sku } });
      const bin = atob(pdfBase64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${sku}-line-sheet.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch (e) {
      alert((e as Error).message || "Greška pri generisanju line sheet-a.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <button type="button" onClick={download} disabled={busy} className="btn-outline">
      <Download className="w-3.5 h-3.5" /> {busy ? "Generisanje…" : "Preuzmi Line Sheet"}
    </button>
  );
}


function FreeShippingBanner() {
  const [left, setLeft] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      const ms = end.getTime() - now.getTime();
      const d = Math.floor(ms / 86400000);
      const h = Math.floor((ms % 86400000) / 3600000);
      const m = Math.floor((ms % 3600000) / 60000);
      setLeft(d > 0 ? `${d}d ${h}h ${m}m` : `${h}h ${m}m`);
    };
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="mt-4 flex items-center gap-2 text-[13px]">
      <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
      <span className="font-medium">Besplatna dostava do kraja meseca</span>
      <span className="text-muted-foreground tabular-nums">· još {left ?? "—"}</span>
    </div>
  );
}
