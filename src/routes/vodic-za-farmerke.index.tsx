import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Search } from "lucide-react";
import { Layout } from "@/components/Layout";
import { FIT_LABEL, FitFigure, type FitShape } from "@/components/vodic/FitFigure";
import { BRAND } from "@/lib/brand";
import {
  GUIDE,
  GUIDE_COUNT,
  GUIDE_ITEMS,
  GUIDE_PATH,
  GUIDE_PHOTOS,
  GUIDE_UPDATED,
  guidePath,
} from "@/lib/vodic";

const URL = `${BRAND.url}${GUIDE_PATH}`;
const TITLE = "Vodič za muške farmerke: kroj, broj, pranje | EXIT Denim";
const DESC = `${GUIDE_COUNT} pitanja o muškim farmerkama, svako sa svojom stranicom: koji kroj i broj da uzmete, kako da ih perete i sa čime da ih nosite.`;
const SHARE = `${BRAND.url}/media/vodic/vodic-za-farmerke.jpg`;

export const Route = createFileRoute("/vodic-za-farmerke/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { property: "og:url", content: URL },
      { property: "og:image", content: SHARE },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: SHARE },
    ],
    links: [{ rel: "canonical", href: URL }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "CollectionPage",
              "@id": `${URL}#webpage`,
              url: URL,
              name: TITLE,
              description: DESC,
              inLanguage: "sr-Latn",
              dateModified: GUIDE_UPDATED,
              isPartOf: { "@id": `${BRAND.url}/#website` },
              publisher: { "@id": `${BRAND.url}/#organization` },
              mainEntity: {
                "@type": "ItemList",
                numberOfItems: GUIDE_COUNT,
                itemListElement: GUIDE_ITEMS.map((i, n) => ({
                  "@type": "ListItem",
                  position: n + 1,
                  name: i.q,
                  url: `${BRAND.url}${guidePath(i.slug)}`,
                })),
              },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Početna", item: `${BRAND.url}/` },
                { "@type": "ListItem", position: 2, name: "Vodič za farmerke", item: URL },
              ],
            },
          ],
        }),
      },
    ],
  }),
  component: Guide,
});

const FITS: [FitShape, string][] = [
  ["slim", "sta-je-slim-fit"],
  ["regular-slim", "sta-je-regular-slim"],
  ["regular", "sta-je-regular-odnosno-ravan-kroj"],
  ["relaxed", "sta-je-relaxed-kroj"],
  ["bootcut", "sta-je-bootcut-kroj"],
  ["cropped", "sta-znaci-cropped"],
  ["cargo", "sta-su-cargo-pantalone"],
];

const HERO = GUIDE_PHOTOS.kontejneri;
const SECTION_PHOTO: Record<string, string> = {
  krojevi: "teksas-teksas",
  velicine: "model-ravne",
  materijal: "laser",
  odrzavanje: "crne-majica",
  stil: "teksas-hod",
  kupovina: "polica",
};

const fold = (s: string) =>
  s
    .toLowerCase()
    .replace(/đ/g, "dj")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

function Guide() {
  const [query, setQuery] = useState("");
  const words = fold(query).split(/\s+/).filter(Boolean);
  const active = words.length > 0;
  const sections = useMemo(
    () =>
      GUIDE.map((s) => ({
        ...s,
        items: s.items.filter((i) => {
          const text = fold(`${i.q} ${i.a}`);
          return words.every((w) => text.includes(w));
        }),
      })).filter((s) => s.items.length),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query],
  );
  const found = sections.reduce((n, s) => n + s.items.length, 0);

  return (
    <Layout>
      <div className="vodic">
        <section className="vodic-hero vodic-hub-hero">
          <img
            className="vodic-hub-photo"
            src={HERO.src}
            width={HERO.width}
            height={HERO.height}
            alt={HERO.alt}
            fetchPriority="high"
          />
          <div className="vodic-wrap">
            <nav aria-label="Putanja" className="vodic-crumbs">
              <Link to="/">Početna</Link> <span aria-hidden="true">/</span>{" "}
              <span>Vodič za farmerke</span>
            </nav>
            <h1>Sve što vas zanima o farmerkama</h1>
            <p className="vodic-hub-lead">
              {GUIDE_COUNT} pitanja koja muškarci najčešće postavljaju, sa odgovorima iz radionice u
              kojoj farmerke šijemo od {BRAND.foundedYear}.
            </p>
            <label className="vodic-search">
              <Search aria-hidden="true" />
              <span className="sr-only">Pretražite pitanja</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Na primer: butine, crne, skraćivanje"
                autoComplete="off"
              />
            </label>
            <p className="vodic-search-count" role="status">
              {active ? `Pronađeno: ${found}` : ""}
            </p>
          </div>
          <ul className="vodic-hub-fits" aria-label="Krojevi">
            {FITS.map(([fit, slug]) => (
              <li key={fit}>
                <Link to="/vodic-za-farmerke/$slug" params={{ slug }}>
                  <FitFigure fit={fit} />
                  <span>{FIT_LABEL[fit]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <nav aria-label="Oblasti vodiča" className="vodic-areas">
          <ul className="vodic-wrap">
            {GUIDE.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`}>
                  {s.title} <span>{s.items.length}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="vodic-wrap vodic-hub-body">
          {sections.map((s) => {
            const photo = GUIDE_PHOTOS[SECTION_PHOTO[s.id]];
            return (
              <section key={s.id} id={s.id}>
                <header>
                  <h2>{s.title}</h2>
                  <p>{s.lead}</p>
                  {!active && (
                    <img
                      src={photo.src}
                      width={photo.width}
                      height={photo.height}
                      alt={photo.alt}
                      loading="lazy"
                      decoding="async"
                    />
                  )}
                </header>
                <ul>
                  {s.items.map((i) => (
                    <li key={i.slug}>
                      <Link to="/vodic-za-farmerke/$slug" params={{ slug: i.slug }}>
                        <h3>{i.q}</h3>
                        <p>{i.a}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          {!sections.length && (
            <p className="vodic-empty">
              Nema pitanja sa tim rečima. Pišite nam na{" "}
              <a href={BRAND.whatsapp}>WhatsApp ili Viber, {BRAND.phoneLabel}</a>, i odgovorićemo
              vam.
            </p>
          )}
        </div>

        <section className="vodic-cta">
          <div className="vodic-wrap">
            <h2>Znate visinu i težinu? To je dovoljno za broj.</h2>
            <div>
              <Link to="/moj-kroj" className="vodic-button">
                Pronađite svoj broj <ArrowRight aria-hidden="true" />
              </Link>
              <Link to="/exit-ili-levis" className="vodic-link">
                Nosite Levi's? Uporedite broj i kroj
              </Link>
            </div>
          </div>
        </section>
      </div>
    </Layout>
  );
}
