import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, Check, ChevronDown, X } from "lucide-react";

import { BuyCard } from "@/components/BuyCard";
import { CatalogUnavailable } from "@/components/CatalogUnavailable";
import { ChoiceSheet } from "@/components/ChoiceSheet";
import { FIT_NOTE, FitPicker, fitTiles } from "@/components/FitPicker";
import { Layout } from "@/components/Layout";
import { SizeGrid } from "@/components/SizeGrid";
import { useAuth } from "@/hooks/useAuth";
import { useMySizes } from "@/hooks/useMySizes";
import { loadCatalog } from "@/lib/catalog-loader";
import { keep, recall } from "@/lib/catalog-memory";
import { fitName } from "@/lib/fit-names";
import { fitPhoto } from "@/lib/fit-photos";
import { NEAR, featured, isFullPrice, jeansFirst } from "@/lib/merchandising";
import { getMyProfile } from "@/lib/orders.functions";
import { catalogStateQuery, productsQuery } from "@/lib/product-queries";
import { type ProductWithStock } from "@/lib/products.functions";
import { matchesQuery } from "@/lib/search";
import { SHADES, shadeOf } from "@/lib/shades";
import { rememberSize } from "@/lib/shopper-context";

export const Route = createFileRoute("/katalog")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },

      { title: "Muški jeans i pantalone, online prodaja Srbija | EXIT Denim" },
      {
        name: "description",
        content:
          "Muški jeans, chino i cargo pantalone iz domaće proizvodnje, svi modeli na jednom mestu. Cene od 5.990 din, plaćanje pouzećem, besplatna dostava po Srbiji.",
      },
      {
        property: "og:title",
        content: "Muški jeans i pantalone, online prodaja Srbija | EXIT Denim",
      },
      {
        property: "og:description",
        content:
          "Muški jeans, chino i cargo pantalone iz domaće proizvodnje, svi modeli na jednom mestu. Cene od 5.990 din, besplatna dostava po Srbiji.",
      },
      { property: "og:url", content: "https://www.exit.fashion/katalog" },
    ],
    links: [{ rel: "canonical", href: "https://www.exit.fashion/katalog" }],
  }),
  loader: ({ context }) => loadCatalog(context.queryClient),
  validateSearch: (
    s: Record<string, unknown>,
  ): { q?: string; fit?: string; group?: "wide"; cat?: "jeans" | "chino" | "cargo" | "promo" } => ({
    // „?q=34“ iz poruke ili oglasa stiže kao broj, ne kao tekst.
    q: typeof s.q === "string" || typeof s.q === "number" ? String(s.q) : undefined,
    fit: typeof s.fit === "string" ? s.fit : undefined,
    group: s.group === "wide" ? ("wide" as const) : undefined,
    cat:
      s.cat === "jeans" || s.cat === "chino" || s.cat === "cargo" || s.cat === "promo"
        ? s.cat
        : undefined,
  }),
  component: Katalog,
});

const WIDE_FITS = ["Relaxed", "Bootcut", "Flare"];
const SIZES = ["31", "32", "33", "34", "36", "38", "40"];

type Cat = "all" | "jeans" | "chino" | "cargo" | "promo";
type SortKey = "featured" | "bestsellers" | "price-asc" | "price-desc";
type Choice = {
  cat: Cat;
  fit: string | null;
  wide: boolean;
  size: string | null;
  /** „Moj broj“: svaki model u broju po merama kupca. Izabran jedan broj ga isključuje. */
  mine: boolean;
  shade: string | null;
  query: string;
  sort: SortKey;
};
/** Izbor koji je otvoren u prozoru. */
type Panel = "size" | "fit" | "shade" | "sort";

const CATS: { key: Cat; label: string; title: string }[] = [
  { key: "all", label: "Sve", title: "Svi modeli" },
  { key: "jeans", label: "Farmerke", title: "Farmerke" },
  { key: "promo", label: "Promo cene", title: "Promotivne cene" },
  { key: "chino", label: "Chino", title: "Chino pantalone" },
  { key: "cargo", label: "Cargo", title: "Cargo pantalone" },
];
const SORTS: { key: SortKey; label: string }[] = [
  { key: "featured", label: "Preporučeno" },
  { key: "bestsellers", label: "Najprodavanije" },
  { key: "price-asc", label: "Prvo niža cena" },
  { key: "price-desc", label: "Prvo viša cena" },
];
const GRID = "grid grid-cols-2 md:grid-cols-4 gap-x-3 md:gap-x-4 gap-y-8 md:gap-y-10";

const models = (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? "model" : "modela"}`;
const inStock = (p: ProductWithStock) => Object.values(p.stock || {}).some((n) => n > 0);
const inCat = (p: ProductWithStock, key: Cat) =>
  key === "all" || (key === "promo" ? !isFullPrice(p) : p.category === key);
const matches = (p: ProductWithStock, c: Choice) =>
  inCat(p, c.cat) &&
  (!c.fit || p.fit === c.fit) &&
  (!c.wide || WIDE_FITS.includes(p.fit as string)) &&
  (!c.size || (p.stock?.[c.size] ?? 0) > 0) &&
  (!c.shade || shadeOf(p.color)?.key === c.shade) &&
  (!c.query.trim() || matchesQuery(p, c.query.trim().toLowerCase()));

type Search = { q?: string; fit?: string; group?: "wide"; cat?: Exclude<Cat, "all"> };
/** Izbor iz adrese: meni, strane krojeva i birač broja vode ovde sa već izabranim krojem ili brojem. */
const fromSearch = (s: Search): Choice => {
  const q = s.q?.trim() ?? "";
  const size = SIZES.includes(q) ? q : null;
  const fit = s.fit && s.fit in NEAR ? s.fit : null;
  return {
    cat: s.cat ?? (fit ? "jeans" : "all"),
    fit,
    wide: s.group === "wide",
    size,
    mine: false,
    shade: null,
    query: size ? "" : q,
    sort: "featured",
  };
};

/**
 * Katalog (vlasnik, 29. 12. 2026: „nije lepo, nije intuitivno i nije high converting“). Gore je
 * kategorija i kroj slikom; ispod je jedna traka koja prati kupca (broj, kroj, boja, redosled),
 * puna i u jednom redu. Svaki izbor je jedan dodir, a kad je broj izabran, svaka kartica ide pravo
 * u korpu. Izbor koji ne bi dao nijedan model se ne nudi.
 */
function Katalog() {
  const { data: products } = useSuspenseQuery(productsQuery());
  // Samo kada baza ne odgovara: umesto prazne liste ide obaveštenje sa kontaktom.
  const { data: catalogState } = useSuspenseQuery(catalogStateQuery());
  const catalogDown = catalogState === "down" && products.length === 0;

  const fetchProfile = useServerFn(getMyProfile);
  const { user } = useAuth();
  const [approved, setApproved] = useState(false);
  useEffect(() => {
    if (user) fetchProfile({}).then((r) => setApproved(r.profile?.status === "approved"));
  }, [user]); // eslint-disable-line

  const search = Route.useSearch();
  // „Nazad“ sa modela: isti izbor kao kad je kupac otišao, pa je i model na istom mestu.
  const [choice, setChoice] = useState<Choice>(() => recall<Choice>() ?? fromSearch(search));
  useEffect(() => keep(choice satisfies Choice), [choice]);
  // Meni i pretraga vode na istu stranu sa drugim izborom.
  const link = [search.cat, search.fit, search.group, search.q].join();
  const seenLink = useRef(link);
  useEffect(() => {
    if (seenLink.current === link) return;
    seenLink.current = link;
    setChoice(fromSearch(search));
  }, [link]); // eslint-disable-line

  const { cat, fit, wide, size, shade, query, sort } = choice;
  const my = useMySizes(products);
  const mine = choice.mine && my.available;
  const sizeOf = (p: ProductWithStock) => (mine ? my.of(p) : size);
  const count = (part: Partial<Choice>) =>
    products.filter((p) => matches(p, { ...choice, ...part })).length;
  /** Nov izbor zadržava ostale dok ima modela; ako ih nema, prvo otpada boja, pa broj. */
  const choose = (part: Partial<Choice>) =>
    setChoice((c) => {
      const next = { ...c, ...part };
      const tries: Partial<Choice>[] = [{}, { shade: null }, { shade: null, size: null }];
      const kept = tries
        .map((t) => ({ ...next, ...t, ...part }))
        .find((t) => products.some((p) => matches(p, t)));
      return kept ?? next;
    });

  // Kategorija bez modela se ne nudi (promotivne cene se gase same, po datumu).
  const cats = CATS.filter((c) => products.some((p) => inCat(p, c.key)));
  const withFits = cat === "all" || cat === "jeans" || cat === "promo";
  const fits = fitTiles(products).map((t) => t.fit);
  const shades = SHADES.filter((s) =>
    products.some((p) => inCat(p, cat) && shadeOf(p.color)?.key === s.key),
  );
  const sorts = SORTS.filter((s) => s.key !== "bestsellers" || products.some((p) => p.bestseller));
  const chosen = [fit || wide, size || mine, shade, query].filter(Boolean).length;

  const pickCat = (key: Cat) =>
    choose(
      key === "chino" || key === "cargo" ? { cat: key, fit: null, wide: false } : { cat: key },
    );
  // Kroj znači farmerke; ponovni dodir na isti kroj vraća kategoriju u kojoj je kupac bio.
  const catBefore = useRef<Cat>("all");
  const pickFit = (f: string | null) => {
    if (f && !fit) catBefore.current = cat;
    choose({
      fit: f,
      wide: false,
      cat: f ? (cat === "promo" ? "promo" : "jeans") : catBefore.current,
    });
  };
  const clear = () => setChoice({ ...fromSearch({}), cat, sort });

  const list = useMemo(() => {
    const found = products.filter((p) => matches(p, choice));
    if (sort === "featured") return featured(found);
    // Najprodavaniji prvi (iz stvarnih porudžbina), ostali redom kao „Preporučeno“.
    if (sort === "bestsellers")
      return jeansFirst([...found].sort((a, b) => (a.bestseller || 99) - (b.bestseller || 99)));
    const dir = sort === "price-asc" ? 1 : -1;
    return [...found].sort((a, b) => dir * (Number(a.retail) - Number(b.retail)));
  }, [products, choice, sort]);

  // Malo modela (Bootcut ima jedan): ispod idu farmerke najsličnijeg kroja, u istom broju.
  const similar = useMemo(() => {
    if (catalogDown || list.length > 3) return [];
    const near = fit ? NEAR[fit] : [];
    const rank = (p: ProductWithStock) => near.indexOf(p.fit as string) + 1 || 9;
    const rest = products.filter(
      (p) =>
        p.category === "jeans" &&
        inStock(p) &&
        !list.includes(p) &&
        (!size || (p.stock?.[size] ?? 0) > 0),
    );
    return featured(rest)
      .sort((a, b) => rank(a) - rank(b))
      .slice(0, 4);
  }, [products, list, fit, size, catalogDown]);

  const title = query
    ? `„${query}“`
    : fit
      ? `${fitName(fit)} farmerke`
      : wide
        ? "Široke farmerke"
        : CATS.find((c) => c.key === cat)!.title;

  // Prozor sa izborom; na računaru se otvara ispod dugmeta.
  const [panel, setPanel] = useState<{ key: Panel; at: DOMRect | null } | null>(null);
  const lastPanel = useRef<{ key: Panel; at: DOMRect | null }>({ key: "size", at: null });
  if (panel) lastPanel.current = panel;
  const open = (key: Panel) => (event: MouseEvent<HTMLButtonElement>) =>
    setPanel({
      key,
      at: window.matchMedia("(min-width: 768px)").matches
        ? event.currentTarget.getBoundingClientRect()
        : null,
    });

  // Traka zna kad je prilepljena; posle izbora iz nje lista kreće od prvog modela.
  const top = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const mark = top.current;
    if (!mark) return;
    const nav = document.querySelector(".exit-navigation")?.clientHeight ?? 60;
    const watch = new IntersectionObserver(
      ([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < nav + 1),
      {
        rootMargin: `-${nav + 1}px 0px 0px 0px`,
      },
    );
    watch.observe(mark);
    return () => watch.disconnect();
  }, []);
  const toTop = useRef(false);
  const done = (part: Partial<Choice>) => {
    toTop.current = stuck;
    setPanel(null);
    choose(part);
  };
  useEffect(() => {
    if (!toTop.current) return;
    toTop.current = false;
    const mark = top.current;
    const nav = document.querySelector(".exit-navigation")?.clientHeight ?? 60;
    if (mark)
      window.scrollTo({
        top: mark.getBoundingClientRect().top + window.scrollY - nav + 2,
        behavior: "instant",
      });
  }, [choice]);

  // Dok se prozor zatvara, ostaje isti sadržaj na istom mestu.
  const { key: which, at } = panel ?? lastPanel.current;
  const shadeLabel = SHADES.find((s) => s.key === shade)?.label;

  return (
    <Layout>
      <section className="exit-category-heading exit-catalog-top container-x">
        <div className="exit-catalog-title">
          <h1>{title}</h1>
          <span aria-live="polite">{models(list.length)}</span>
        </div>
        <p>Besplatna dostava u Srbiji. Plaćaš kad paket stigne.</p>
        {approved && <p>Prijavljeni ste kao butik: vidite veleprodajne cene.</p>}
        <div className="exit-catalog-tabs" role="group" aria-label="Kategorija">
          {cats.map((c) => (
            <button
              key={c.key}
              type="button"
              aria-pressed={cat === c.key}
              onClick={() => pickCat(c.key)}
            >
              {c.label}
            </button>
          ))}
        </div>
        {withFits && <FitPicker products={products} value={fit} onPick={pickFit} />}
      </section>

      <div ref={top} aria-hidden="true" />
      <div className="exit-catalog-bar" data-stuck={stuck || undefined}>
        <div className="container-x">
          <div className="exit-catalog-pills" role="group" aria-label="Suzi izbor">
            {query && (
              <button
                type="button"
                className="exit-pill"
                aria-pressed="true"
                aria-label={`Ukloni pretragu ${query}`}
                onClick={() => done({ query: "" })}
              >
                „{query}“ <X aria-hidden="true" />
              </button>
            )}
            <Pill
              value={mine ? "Moj broj" : size && `Broj ${size}`}
              label="Broj"
              open={panel?.key === "size"}
              onClick={open("size")}
            />
            {withFits && (
              <Pill
                value={fit ? fitName(fit) : wide ? "Široke" : null}
                label="Kroj"
                open={panel?.key === "fit"}
                onClick={open("fit")}
              />
            )}
            {shades.length > 1 && (
              <Pill
                value={shadeLabel ?? null}
                label="Boja"
                open={panel?.key === "shade"}
                onClick={open("shade")}
              />
            )}
            <Pill
              value={
                sort === "featured" ? null : (SORTS.find((s) => s.key === sort)?.label ?? null)
              }
              label="Poredaj"
              open={panel?.key === "sort"}
              onClick={open("sort")}
            />
            {/* Jedan izbor se poništava u svom prozoru; ovo je za više njih odjednom. */}
            {chosen > 1 && (
              <button
                type="button"
                className="exit-pill-clear"
                onClick={() => {
                  toTop.current = stuck;
                  clear();
                }}
              >
                Poništi
              </button>
            )}
          </div>
        </div>
      </div>

      <section className="exit-catalog-list container-x">
        {catalogDown ? (
          <CatalogUnavailable />
        ) : (
          <>
            {list.length === 0 ? (
              <div className="exit-catalog-empty">
                <h2>{query ? `Nema modela za „${query}“` : "Nema modela sa ovim izborom"}</h2>
                <p>Probaj kroj (Regular, Bootcut), boju ili broj.</p>
                <button
                  type="button"
                  onClick={() => setChoice(fromSearch({}))}
                  className="btn-outline"
                >
                  Prikaži sve modele
                </button>
              </div>
            ) : (
              <div className={GRID}>
                {list.map((p, i) => (
                  <BuyCard
                    key={p.id}
                    product={p}
                    size={sizeOf(p)}
                    advice={my.forProduct(p)}
                    source="katalog"
                    first={i}
                    showB2B={approved}
                    promo={cat === "promo"}
                  />
                ))}
                {list.length % 2 === 1 && !approved && <HelpCard />}
              </div>
            )}
            {similar.length > 0 && (
              <div className="exit-catalog-similar">
                <h2>{list.length === 0 ? "Možda ti odgovara" : "Slični modeli u drugom kroju"}</h2>
                <div className={GRID}>
                  {similar.map((p) => (
                    <BuyCard
                      key={p.id}
                      product={p}
                      size={sizeOf(p)}
                      advice={my.forProduct(p)}
                      source="katalog_slicno"
                      showB2B={approved}
                    />
                  ))}
                </div>
              </div>
            )}
            <p className="exit-catalog-about">
              Muški jeans, chino i cargo pantalone iz naše radionice u Novom Pazaru. Veličine 31–40,
              plaćanje pouzećem, besplatna dostava po celoj Srbiji.
            </p>
          </>
        )}
      </section>

      <ChoiceSheet
        open={Boolean(panel)}
        anchor={at}
        title={{ size: "Koji broj nosiš?", fit: "Kroj", shade: "Boja", sort: "Poredaj" }[which]}
        onClose={() => setPanel(null)}
      >
        {which === "size" && (
          <>
            {my.available && !approved && (
              <Option
                active={mine}
                boxed
                note="Po tvojim merama, za svaki model posebno"
                onClick={() => done({ mine: !mine, size: null })}
              >
                Moj broj
              </Option>
            )}
            <SizeGrid
              sizes={SIZES}
              value={size}
              available={(s) => count({ size: s }) > 0}
              onPick={(s) => {
                if (s !== size) rememberSize(s);
                done({ size: s === size ? null : s, mine: false });
              }}
            />
            {(size || mine) && (
              <Option onClick={() => done({ size: null, mine: false })}>Svi brojevi</Option>
            )}
          </>
        )}
        {which === "fit" && (
          <>
            <Option
              active={!fit && !wide}
              onClick={() => {
                toTop.current = stuck;
                setPanel(null);
                pickFit(null);
              }}
            >
              Svi krojevi
            </Option>
            {fits.map((f) => (
              <Option
                key={f}
                active={fit === f}
                count={count({ fit: f, wide: false, cat: cat === "promo" ? cat : "jeans" })}
                note={FIT_NOTE[f]}
                visual={
                  <img
                    src={fitPhoto(f)?.srcSet.split(" ")[0]}
                    alt=""
                    width={48}
                    height={60}
                    loading="lazy"
                  />
                }
                onClick={() => {
                  toTop.current = stuck;
                  setPanel(null);
                  pickFit(f);
                }}
              >
                {fitName(f)}
              </Option>
            ))}
          </>
        )}
        {which === "shade" && (
          <>
            <Option active={!shade} onClick={() => done({ shade: null })}>
              Sve boje
            </Option>
            {shades.map((s) => (
              <Option
                key={s.key}
                active={shade === s.key}
                count={count({ shade: s.key })}
                visual={<i style={{ background: s.swatch }} />}
                onClick={() => done({ shade: s.key })}
              >
                {s.label}
              </Option>
            ))}
          </>
        )}
        {which === "sort" &&
          sorts.map((s) => (
            <Option key={s.key} active={sort === s.key} onClick={() => done({ sort: s.key })}>
              {s.label}
            </Option>
          ))}
      </ChoiceSheet>
    </Layout>
  );
}

/** Dugme u traci: naziv izbora, a kad je izabrano, sama vrednost. */
function Pill({
  label,
  value,
  open,
  onClick,
}: {
  label: string;
  value: string | null;
  open: boolean;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  return (
    <button
      type="button"
      className="exit-pill"
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label={value ? `${label}: ${value}` : label}
      data-chosen={value ? true : undefined}
      onClick={onClick}
    >
      {value ?? label} <ChevronDown aria-hidden="true" />
    </button>
  );
}

/** Red u prozoru sa izborom; bez modela se vidi, ali ne može da se izabere. */
function Option({
  active,
  boxed,
  count,
  note,
  visual,
  onClick,
  children,
}: {
  active?: boolean;
  /** Kad nije u spisku nego sama iznad dugmadi, ima okvir da se vidi da se dodiruje. */
  boxed?: boolean;
  count?: number;
  note?: string;
  visual?: ReactNode;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="exit-option"
      data-boxed={boxed || undefined}
      aria-pressed={active}
      disabled={count === 0 && !active}
      onClick={onClick}
    >
      {visual}
      <span>
        <b>{children}</b>
        {note && <small>{note}</small>}
      </span>
      {active ? (
        <Check aria-hidden="true" />
      ) : (
        count !== undefined && <em aria-label={models(count)}>{count}</em>
      )}
    </button>
  );
}

/** Popunjava prazno mesto u neparnom redu: ko nije siguran za broj, ovde ga dobija. */
function HelpCard() {
  return (
    <Link to="/moj-kroj" className="exit-help-card">
      <b>Nisi siguran za broj?</b>
      <span>Podesi visinu i težinu, odmah vidiš koji broj ti treba.</span>
      <em>
        Pronađi broj <ArrowRight aria-hidden="true" />
      </em>
    </Link>
  );
}
