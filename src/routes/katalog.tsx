import { FitPicker } from "@/components/FitPicker";
import { SHADES, shadeOf } from "@/lib/shades";
import { fitName } from "@/lib/fit-names";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Search, SlidersHorizontal, X } from "lucide-react";

import { Layout } from "@/components/Layout";
import { ProductCard } from "@/components/ProductCard";
import { keep, recall } from "@/lib/catalog-memory";
import { featured, jeansFirst, isFullPrice } from "@/lib/merchandising";
import { matchesQuery } from "@/lib/search";
import { type ProductWithStock } from "@/lib/products.functions";
import { catalogStateQuery, productsQuery } from "@/lib/product-queries";
import { CatalogUnavailable } from "@/components/CatalogUnavailable";
import { loadCatalog } from "@/lib/catalog-loader";
import { useSuspenseQuery } from "@tanstack/react-query";
import { getMyProfile } from "@/lib/orders.functions";
import { Button } from "@/components/ui/button";
import { useLeave } from "@/hooks/useLeave";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/katalog")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },

      { title: "Muški jeans i pantalone, online prodaja Srbija | EXIT Denim" },
      { name: "description", content: "Muški jeans, chino i cargo pantalone iz domaće proizvodnje, svi modeli na jednom mestu. Cene od 5.990 din, plaćanje pouzećem, besplatna dostava po Srbiji." },
      { property: "og:title", content: "Muški jeans i pantalone, online prodaja Srbija | EXIT Denim" },
      { property: "og:description", content: "Muški jeans, chino i cargo pantalone iz domaće proizvodnje, svi modeli na jednom mestu. Cene od 5.990 din, besplatna dostava po Srbiji." },
      { property: "og:url", content: "https://www.exit.fashion/katalog" },
    ],
    links: [{ rel: "canonical", href: "https://www.exit.fashion/katalog" }],
  }),
  loader: ({ context }) => loadCatalog(context.queryClient),
  validateSearch: (s: Record<string, unknown>): { q?: string; fit?: string; group?: "wide"; cat?: "jeans" | "chino" | "cargo" | "promo" } => ({
    q: typeof s.q === "string" ? s.q : undefined,
    fit: typeof s.fit === "string" ? s.fit : undefined,
    group: s.group === "wide" ? ("wide" as const) : undefined,
    cat: s.cat === "jeans" || s.cat === "chino" || s.cat === "cargo" || s.cat === "promo" ? s.cat : undefined,
  }),
  component: Katalog,
});

const WIDE_FITS = ["Relaxed", "Bootcut", "Flare"];

type Cat = "all" | "jeans" | "chino" | "cargo" | "promo";
type FitFilter = "all" | "Slim" | "Regular Slim" | "Relaxed" | "Bootcut" | "Flare" | "Cargo" | "Cropped";
type SortKey = "featured" | "bestsellers" | "price-asc" | "price-desc" | "name";

type Choice = { cat: Cat; fit: FitFilter; wide: boolean; sizes: string[]; shades: string[]; query: string; inStock: boolean; sort: SortKey };

const CATS: { key: Cat; label: string }[] = [
  { key: "all", label: "Sve" },
  { key: "jeans", label: "Farmerke" },
  { key: "promo", label: "Promotivne cene" },
  { key: "chino", label: "Chino" },
  { key: "cargo", label: "Cargo" },
];
const FITS: FitFilter[] = ["all", "Regular Slim", "Relaxed", "Bootcut", "Cropped", "Slim", "Flare", "Cargo"];
const SIZES = ["31", "32", "33", "34", "36", "38", "40"];

function Katalog() {
  const fetchProfile = useServerFn(getMyProfile);
  const { user } = useAuth();

  const { data: products } = useSuspenseQuery(productsQuery());
  // Samo kada baza ne odgovara: umesto prazne liste ide obaveštenje sa kontaktom.
  const { data: catalogState } = useSuspenseQuery(catalogStateQuery());
  const catalogDown = catalogState === "down" && products.length === 0;
  const [approved, setApproved] = useState(false);

  const inCat = (p: ProductWithStock, key: Cat) =>
    key === "all" || (key === "promo" ? !isFullPrice(p) : p.category === key);
  // Kategorija bez modela se ne nudi (promotivne cene se gase same, po datumu).
  const cats = CATS.filter((c) => products.some((p) => inCat(p, c.key)));
  // Samo krojevi koji imaju model; džeparke su kategorija, ne kroj.
  const fits = FITS.filter((f) => f === "all" || (f !== "Cargo" && products.some((p) => p.fit === f)));

  const search = Route.useSearch();
  // „Nazad“ sa modela: isti filteri kao kad je kupac otišao, pa je i model na istom mestu.
  const [before] = useState(() => recall<Choice>());
  const catFromSearch = (): Cat => (search.cat ?? "all") as Cat;
  const fitFromSearch = (): FitFilter =>
    (FITS as string[]).includes(search.fit ?? "") ? (search.fit as FitFilter) : "all";
  const [cat, setCat] = useState<Cat>(() => before?.cat ?? catFromSearch());
  const [fit, setFit] = useState<FitFilter>(() => before?.fit ?? fitFromSearch());
  const [wide, setWide] = useState(before?.wide ?? search.group === "wide");
  // Keep filters in sync when the menu navigates within /katalog
  const link = [search.cat, search.fit, search.group].join();
  const seenLink = useRef(link);
  useEffect(() => {
    if (seenLink.current === link) return;
    seenLink.current = link;
    setCat(catFromSearch());
    setFit(fitFromSearch());
    setWide(search.group === "wide");
  }, [link]); // eslint-disable-line
  const [sizes, setSizes] = useState<string[]>(before?.sizes ?? []);
  const [shades, setShades] = useState<string[]>(before?.shades ?? []);
  const [query, setQuery] = useState(before?.query ?? search.q ?? "");
  const seenQuery = useRef(search.q);
  useEffect(() => {
    if (seenQuery.current === search.q) return;
    seenQuery.current = search.q;
    setQuery(search.q ?? "");
  }, [search.q]);
  const [inStock, setInStock] = useState(before?.inStock ?? false);
  const [sort, setSort] = useState<SortKey>(before?.sort ?? "featured");
  useEffect(() => {
    keep({ cat, fit, wide, sizes, shades, query, inStock, sort } satisfies Choice);
  }, [cat, fit, wide, sizes, shades, query, inStock, sort]);
  const [drawer, setDrawer] = useState(false);
  const { shown: drawerShown, closing: drawerClosing } = useLeave(drawer);
  const closeDrawer = () => setDrawer(false);

  useEffect(() => {
    if (user) fetchProfile({}).then((r) => setApproved(r.profile?.status === "approved"));
  }, [user]); // eslint-disable-line

  // Chino i cargo nemaju krojeve farmerki, pa izbor kroja tu ne sme da ostavi praznu listu.
  const pickCat = (key: Cat) => {
    setCat(key);
    if (key === "chino" || key === "cargo") {
      setFit("all");
      setWide(false);
    }
  };
  // Drugi dodir na isti kroj vraća kategoriju u kojoj je kupac bio.
  const beforeTile = useRef<Cat>("all");
  const pickTile = (f: string | null) => {
    setWide(false);
    if (f) {
      if (fit === "all") beforeTile.current = cat;
      setFit(f as FitFilter);
      setCat("jeans");
    } else {
      setFit("all");
      setCat(beforeTile.current);
    }
  };

  // Prozor sa filterima: fokus ulazi u njega i ostaje u njemu, Escape ga zatvara.
  const drawerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!drawer) return;
    const opener = document.activeElement as HTMLElement | null;
    drawerRef.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return setDrawer(false);
      if (e.key !== "Tab" || !drawerRef.current) return;
      const all = drawerRef.current.querySelectorAll<HTMLElement>("button, input, select, a[href]");
      const first = all[0];
      const last = all[all.length - 1];
      const inside = drawerRef.current.contains(document.activeElement);
      if (e.shiftKey ? document.activeElement === first || !inside : document.activeElement === last || !inside) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus({ preventScroll: true });
    };
  }, [drawer]);

  const toggleShade = (s: string) =>
    setShades((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  const shadeChoices = SHADES.filter((s) => products.some((p) => shadeOf(p.color)?.key === s.key));
  // „Samo na stanju“ ima smisla tek kad je neki model rasprodat.
  const someSoldOut = products.some((p) => !Object.values(p.stock || {}).some((n) => n > 0));

  const toggleSize = (s: string) =>
    setSizes((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));

  const clearAll = () => {
    setCat("all"); setFit("all"); setWide(false); setSizes([]); setShades([]); setQuery(""); setInStock(false); setSort("featured");
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = products.filter((p) => {
      if (!inCat(p, cat)) return false;
      if (fit !== "all" && p.fit !== fit) return false;
      if (wide && !WIDE_FITS.includes(p.fit as string)) return false;
      if (q && !matchesQuery(p, q)) return false;
      if (shades.length && !shades.includes(shadeOf(p.color)?.key ?? "")) return false;
      if (sizes.length && !sizes.some((s) => (p.stock?.[s] ?? 0) > 0)) return false;
      if (inStock && !Object.values(p.stock || {}).some((n) => n > 0)) return false;
      return true;
    });
    if (sort === "featured") list = featured(list);
    // Najprodavaniji prvi (iz stvarnih porudžbina), ostali redom kao „Preporučeno“.
    if (sort === "bestsellers") list = jeansFirst([...list].sort((a, b) => (a.bestseller || 99) - (b.bestseller || 99)));
    if (sort === "price-asc") list = [...list].sort((a, b) => Number(a.retail) - Number(b.retail));
    if (sort === "price-desc") list = [...list].sort((a, b) => Number(b.retail) - Number(a.retail));
    if (sort === "name") list = [...list].sort((a, b) => a.name.localeCompare(b.name, "sr"));
    return list;
  }, [products, cat, fit, wide, sizes, shades, query, inStock, sort]);

  // Kad filteri ništa ne nađu: četiri modela na stanju, umesto prazne strane.
  const suggestions = useMemo(
    () =>
      filtered.length
        ? []
        : products.filter((p) => Object.values(p.stock || {}).some((n) => n > 0)).slice(0, 4),
    [filtered.length, products],
  );

  const activeCount =
    (cat !== "all" ? 1 : 0) + (fit !== "all" ? 1 : 0) + (wide ? 1 : 0) + sizes.length + shades.length + (query ? 1 : 0) + (inStock ? 1 : 0);

  const Sidebar = (
    <aside className="space-y-8">
      {/* Search */}
      <div>
        <div className="eyebrow mb-3">Pretraga</div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Kroj, boja, broj ili šifra"
            className="w-full bg-background/60 border border-border pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:border-foreground transition-colors"
          />
        </div>
      </div>

      <FilterBlock title="Kategorija">
        <ul>
          {cats.map((c) => {
            const count = products.filter((p) => inCat(p, c.key)).length;
            const active = cat === c.key;
            return (
              <li key={c.key}>
                <button
                  onClick={() => pickCat(c.key)}
                  className={`w-full flex items-center justify-between min-h-11 text-sm transition-colors ${
                    active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={`w-1 h-1 rounded-full transition-all ${active ? "bg-accent scale-150" : "bg-transparent"}`} />
                    {c.label}
                  </span>
                  <span className="text-xs tabular-nums text-muted-foreground">{count}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </FilterBlock>

      <FilterBlock title="Kroj">
        <div className="flex flex-wrap gap-1.5">
          {fits.map((f) => {
            const active = fit === f;
            return (
              <button
                key={f}
                onClick={() => setFit(f)}
                className={`min-h-11 rounded-md px-3.5 text-sm border transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-transparent text-muted-foreground border-border hover:border-foreground hover:text-foreground"
                }`}
              >
                {f === "all" ? "Svi" : fitName(f)}
              </button>
            );
          })}
        </div>
      </FilterBlock>

      <FilterBlock title="Veličina">
        <div className="grid grid-cols-4 gap-1.5">
          {SIZES.map((s) => {
            const active = sizes.includes(s);
            return (
              <button
                key={s}
                onClick={() => toggleSize(s)}
                className={`min-h-11 rounded-md text-sm tabular-nums border transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "border-border text-foreground/80 hover:border-foreground"
                }`}
              >
                {s}
              </button>
            );
          })}
        </div>
      </FilterBlock>

      <FilterBlock title="Boja">
        <ul className="grid grid-cols-2 gap-x-3">
          {shadeChoices.map((s) => {
            const active = shades.includes(s.key);
            return (
              <li key={s.key}>
                <button onClick={() => toggleShade(s.key)} aria-pressed={active} className={`flex w-full items-center gap-2.5 min-h-11 text-left text-sm ${active ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                  <span aria-hidden="true" className={`h-6 w-6 shrink-0 rounded-full border ${active ? "ring-2 ring-primary ring-offset-2" : "border-border"}`} style={{ background: s.swatch }} />
                  {s.label}
                </button>
              </li>
            );
          })}
        </ul>
      </FilterBlock>

      {someSoldOut && <FilterBlock title="Dostupnost">
        <label className="flex items-center gap-2.5 text-sm cursor-pointer group">
          <span className="relative inline-flex items-center">
            <input
              type="checkbox"
              checked={inStock}
              onChange={(e) => setInStock(e.target.checked)}
              className="peer sr-only"
            />
            <span className="w-4 h-4 border border-border peer-checked:bg-foreground peer-checked:border-foreground transition-colors" />
            <span className="absolute left-1 top-1 w-2 h-2 bg-background scale-0 peer-checked:scale-100 transition-transform" />
          </span>
          <span className="text-foreground/80 group-hover:text-foreground transition-colors">Samo na stanju</span>
        </label>
      </FilterBlock>}

      {activeCount > 0 && (
        <button onClick={clearAll} className="min-h-11 text-sm underline underline-offset-4 text-muted-foreground hover:text-foreground">
          Obriši sve ({activeCount})
        </button>
      )}
    </aside>
  );

  return (
    <Layout>
      {/* Header — denim texture */}
      <section className="exit-category-heading container-x pt-8 pb-5">
        <h1 className="text-2xl">Svi modeli.</h1>
        <p className="mt-3 text-sm max-w-xl text-muted-foreground">Muške farmerke iz naše radionice u Novom Pazaru. Veličine 31–40. Plaćanje pouzećem, besplatna dostava po celoj Srbiji.</p>
        {approved && <p className="text-sm mt-2">Prijavljeni ste kao butik: vidite veleprodajne cene.</p>}
        <div className="flex flex-wrap gap-2 mt-4">
          {cats.map((c) => <Button key={c.key} variant="fashion" className={`h-11 px-4 text-sm ${cat === c.key ? "bg-primary text-primary-foreground" : ""}`} aria-pressed={cat === c.key} onClick={() => pickCat(c.key)}>{c.label}</Button>)}
        </div>
        {(cat === "all" || cat === "jeans") && (
          <div className="mt-5">
            <FitPicker products={products} value={fit === "all" ? null : fit} onPick={pickTile} />
          </div>
        )}
      </section>

      {/* Toolbar — sticky */}
      <div className="exit-catalog-bar sticky top-[76px] z-30 bg-background/85 backdrop-blur-md border-b border-border">
        <div className="container-x flex items-center justify-between py-3 gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setDrawer(true)}
              className="inline-flex items-center gap-2 min-h-11 rounded-md px-3.5 border border-border text-sm hover:border-foreground transition-colors"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" /> Filteri{activeCount > 0 && ` · ${activeCount}`}
            </button>
            <div className="text-sm text-muted-foreground tabular-nums">
              {filtered.length} {filtered.length % 10 === 1 && filtered.length % 100 !== 11 ? "model" : "modela"}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm text-muted-foreground hidden sm:inline">Sortiraj</label>
            <select
              aria-label="Sortiraj modele"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="bg-transparent min-h-11 min-w-0 rounded-md border border-border pl-3 pr-4 sm:pr-8 text-sm focus:outline-none focus:border-foreground appearance-none cursor-pointer"
            >
              <option value="featured">Preporučeno</option>
              {products.some((p) => p.bestseller) && <option value="bestsellers">Najprodavanije</option>}
              <option value="price-asc">Cena: od niže</option>
              <option value="price-desc">Cena: od više</option>
              <option value="name">Naziv A–Ž</option>
            </select>
          </div>
        </div>

        {/* Active chips */}
        {activeCount > 0 && (
          <div className="container-x pb-3 flex flex-wrap gap-1.5">
            {cat !== "all" && <Chip onRemove={() => setCat("all")}>{CATS.find((c) => c.key === cat)?.label}</Chip>}
            {fit !== "all" && <Chip onRemove={() => setFit("all")}>{fitName(fit)}</Chip>}
            {wide && <Chip onRemove={() => setWide(false)}>Široke nogavice</Chip>}
            {sizes.map((s) => <Chip key={s} onRemove={() => toggleSize(s)}>Veličina {s}</Chip>)}
            {shades.map((k) => <Chip key={k} onRemove={() => toggleShade(k)}>{SHADES.find((s) => s.key === k)?.label}</Chip>)}
            {inStock && <Chip onRemove={() => setInStock(false)}>Na stanju</Chip>}
            {query && <Chip onRemove={() => setQuery("")}>„{query}“</Chip>}
          </div>
        )}
      </div>

      {/* Main grid */}
      <section className="py-8 md:py-12">
        <div className="container-x">


          <div>
            {catalogDown ? (
              <CatalogUnavailable />
            ) : filtered.length === 0 ? (
              <div>
                <div className="text-center py-14 border border-border rounded-md">
                  <div className="serif text-2xl">
                    {query.trim() ? <>Nema modela za „{query.trim()}“</> : "Nema modela sa ovim filterima"}
                  </div>
                  <p className="text-sm text-muted-foreground mt-2 px-6">
                    Probajte kroj (Regular, Regular Slim), boju ili broj, ili pogledajte sve modele.
                  </p>
                  <button onClick={clearAll} className="btn-outline mt-6">Prikaži sve modele</button>
                </div>
                {suggestions.length > 0 && (
                  <div className="mt-10">
                    <div className="eyebrow">Možda vam se dopadnu</div>
                    <div className="mt-5 grid grid-cols-2 md:grid-cols-4 gap-x-2 md:gap-x-3 gap-y-8">
                      {suggestions.map((p) => <ProductCard key={p.id} product={p} showB2B={approved} />)}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-x-2 md:gap-x-3 gap-y-8 md:gap-y-12">
                {filtered.map((p, i) => <ProductCard key={p.id} product={p} first={i} showB2B={approved} promo={cat === "promo"} />)}
              </div>
            )}
          </div>
        </div>
      </section>


      {/* Mobile drawer */}
      {drawerShown && (
        <div className="exit-window fixed inset-0 z-50" data-closing={drawerClosing || undefined}>
          <div className="absolute inset-0 exit-window-shade bg-foreground/40" onClick={() => closeDrawer()} />
          <div ref={drawerRef} role="dialog" aria-modal="true" aria-label="Filteri" className="exit-window-side absolute right-0 top-0 h-full w-[86%] max-w-sm bg-background border-l border-border overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-border sticky top-0 bg-background">
              <h2 className="text-lg">Filteri</h2>
              <button onClick={() => closeDrawer()} aria-label="Zatvori filtere" className="-mr-2 grid h-11 w-11 place-items-center"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6">{Sidebar}</div>
            <div className="p-5 border-t border-border sticky bottom-0 bg-background">
              <button onClick={() => closeDrawer()} className="btn-primary w-full">Prikaži {filtered.length} {filtered.length % 10 === 1 && filtered.length % 100 !== 11 ? "model" : "modela"}</button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

function FilterBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-3 text-sm font-semibold">{title}</div>
      {children}
    </div>
  );
}

function Chip({ children, onRemove }: { children: React.ReactNode; onRemove: () => void }) {
  return (
    <button
      onClick={onRemove}
      className="inline-flex items-center gap-1.5 min-h-11 rounded-md px-3 text-sm border border-border bg-background hover:border-foreground transition-colors group"
    >
      {children}
      <X className="w-3 h-3 text-muted-foreground group-hover:text-foreground" />
    </button>
  );
}
