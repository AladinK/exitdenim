import { Fragment } from "react";
import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Layout } from "@/components/Layout";
import { ProductCard } from "@/components/ProductCard";
import { GuideVisual } from "@/components/vodic/GuideVisual";
import { BRAND } from "@/lib/brand";
import { landingByPath, landingItems } from "@/lib/landing-pages";
import { catalogQuery, productsQuery } from "@/lib/product-queries";
import {
  GUIDE,
  GUIDE_ITEMS,
  GUIDE_MERGED,
  GUIDE_PATH,
  GUIDE_PHOTOS,
  GUIDE_PUBLISHED,
  GUIDE_UPDATED,
  GUIDE_UPDATED_LABEL,
  guideImage,
  guideItem,
  guidePath,
  loadGuideArticle,
  plainText,
  type GuideArticle,
} from "@/lib/vodic";

// Jedno pitanje iz vodiča na svojoj stranici: odgovor odmah ispod naslova, crtež, objašnjenje,
// dodatna pitanja, pravi modeli i srodna pitanja. Tekstovi su u src/content/vodic/.

export const Route = createFileRoute("/vodic-za-farmerke/$slug")({
  loader: async ({ params, context }) => {
    if (Object.hasOwn(GUIDE_MERGED, params.slug))
      throw redirect({
        to: "/vodic-za-farmerke/$slug",
        params: { slug: GUIDE_MERGED[params.slug] },
        statusCode: 301,
      });
    const article = await loadGuideArticle(params.slug);
    if (!article) throw notFound();
    // Tekst mora da radi i kad katalog ne odgovara, zato ovde nema statusa 503.
    if (article.models)
      await context.queryClient.ensureQueryData(catalogQuery()).catch(() => undefined);
    return article;
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const a = loaderData;
    const url = `${BRAND.url}${guidePath(a.slug)}`;
    const title = `${a.title} | EXIT Denim`;
    const image = guideImage(a.slug);
    const section = GUIDE.find((s) => s.id === a.section)!;
    const org = { "@id": `${BRAND.url}/#organization` };
    const graph: Record<string, unknown>[] = [
      {
        "@type": "BlogPosting",
        "@id": `${url}#clanak`,
        headline: a.q,
        name: a.title,
        description: a.description,
        abstract: a.answer,
        url,
        mainEntityOfPage: url,
        image: { "@type": "ImageObject", url: image, width: 1200, height: 630 },
        inLanguage: "sr-Latn",
        articleSection: section.title,
        datePublished: GUIDE_PUBLISHED,
        dateModified: GUIDE_UPDATED,
        author: org,
        publisher: org,
        isPartOf: { "@id": `${BRAND.url}${GUIDE_PATH}#webpage` },
        ...(a.sources.length
          ? { citation: a.sources.map((s) => ({ "@type": "WebPage", name: s.name, url: s.url })) }
          : {}),
      },
      {
        "@type": "FAQPage",
        "@id": `${url}#pitanja`,
        mainEntity: [{ q: a.q, a: a.answer }, ...a.faq].map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: plainText(f.a) },
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Početna", item: `${BRAND.url}/` },
          {
            "@type": "ListItem",
            position: 2,
            name: "Vodič za farmerke",
            item: `${BRAND.url}${GUIDE_PATH}`,
          },
          { "@type": "ListItem", position: 3, name: a.q, item: url },
        ],
      },
      ...(a.visual.kind === "steps"
        ? [
            {
              "@type": "HowTo",
              name: a.q,
              step: a.visual.items.map((s, i) => ({
                "@type": "HowToStep",
                position: i + 1,
                name: s.t,
                text: s.d,
              })),
            },
          ]
        : []),
    ];
    return {
      meta: [
        { title },
        { name: "description", content: a.description },
        { name: "robots", content: "index, follow, max-image-preview:large, max-snippet:-1" },
        { property: "og:title", content: a.q },
        { property: "og:description", content: a.description },
        { property: "og:type", content: "article" },
        { property: "og:url", content: url },
        { property: "og:image", content: image },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { property: "og:image:alt", content: a.q },
        { property: "article:published_time", content: GUIDE_PUBLISHED },
        { property: "article:modified_time", content: GUIDE_UPDATED },
        { property: "article:section", content: section.title },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:image", content: image },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }),
        },
      ],
    };
  },
  component: GuideArticlePage,
});

const LINK = /\[([^\]]+)\]\(([^)]+)\)/g;

/** Putanja iz teksta može da ima i deo strane (/putanja#deo), a ruter ga traži odvojeno. */
const linkTo = (href: string) => {
  const [to, hash] = href.split("#");
  return { to: to as "/", hash };
};

/** Pasus sa linkovima zapisanim kao [tekst](/putanja). */
function Text({ children }: { children: string }) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of children.matchAll(LINK)) {
    parts.push(
      children.slice(last, m.index),
      <Link key={m.index} {...linkTo(m[2])}>
        {m[1]}
      </Link>,
    );
    last = m.index + m[0].length;
  }
  parts.push(children.slice(last));
  return (
    <>
      {parts.map((p, i) => (
        <Fragment key={i}>{p}</Fragment>
      ))}
    </>
  );
}

const anchor = (i: number) => `deo-${i + 1}`;

function GuideArticlePage() {
  const a = Route.useLoaderData();
  const at = GUIDE_ITEMS.findIndex((i) => i.slug === a.slug);
  const prev = GUIDE_ITEMS[at - 1];
  const next = GUIDE_ITEMS[at + 1];
  const section = GUIDE.find((s) => s.id === a.section)!;
  const photo = a.photo ? GUIDE_PHOTOS[a.photo] : undefined;
  const related = a.related.map(guideItem).filter((r) => !!r);

  return (
    <Layout>
      <article className="vodic">
        <header className="vodic-hero" data-kind={a.visual.kind}>
          <div className="vodic-wrap vodic-hero-grid">
            <div className="vodic-hero-text">
              <nav aria-label="Putanja" className="vodic-crumbs">
                <Link to="/vodic-za-farmerke">Vodič za farmerke</Link>{" "}
                <span aria-hidden="true">/</span>{" "}
                <Link to="/vodic-za-farmerke" hash={section.id}>
                  {section.title}
                </Link>
              </nav>
              <h1>{a.q}</h1>
              <p className="vodic-answer">{a.answer}</p>
            </div>
            <GuideVisual data={a.visual} />
          </div>
        </header>

        <ul className="vodic-key vodic-wrap" aria-label="Najvažnije">
          {a.key.map((k) => (
            <li key={k}>{k}</li>
          ))}
        </ul>

        <div className="vodic-wrap vodic-body">
          <aside>
            <nav aria-label="Na ovoj strani">
              <strong>Na ovoj strani</strong>
              <ul>
                {a.blocks.map((b, i) => (
                  <li key={b.h}>
                    <a href={`#${anchor(i)}`}>{b.h}</a>
                  </li>
                ))}
                <li>
                  <a href="#pitanja">Još pitanja</a>
                </li>
              </ul>
            </nav>
          </aside>

          <div className="vodic-text">
            {a.blocks.map((b, i) => (
              <Fragment key={b.h}>
                <section id={anchor(i)}>
                  <h2>{b.h}</h2>
                  {b.p?.map((p) => (
                    <p key={p}>
                      <Text>{p}</Text>
                    </p>
                  ))}
                  {b.list && (
                    <ul>
                      {b.list.map((l) => (
                        <li key={l}>
                          <Text>{l}</Text>
                        </li>
                      ))}
                    </ul>
                  )}
                  {b.table && (
                    <div className="vodic-table" tabIndex={0} role="region" aria-label={b.h}>
                      <table>
                        <thead>
                          <tr>
                            {b.table.head.map((h, c) => (
                              <th key={c} scope="col">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {b.table.rows.map((r) => (
                            <tr key={r.join("|")}>
                              {r.map((c, k) =>
                                k === 0 ? (
                                  <th key={k} scope="row">
                                    <Text>{c}</Text>
                                  </th>
                                ) : (
                                  <td key={k}>
                                    <Text>{c}</Text>
                                  </td>
                                ),
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
                {i === 1 && photo && (
                  <figure
                    className="vodic-photo"
                    data-tall={photo.height > photo.width || undefined}
                  >
                    <img
                      src={photo.src}
                      width={photo.width}
                      height={photo.height}
                      alt={photo.alt}
                      loading="lazy"
                      decoding="async"
                    />
                    {photo.caption && <figcaption>{photo.caption}</figcaption>}
                  </figure>
                )}
              </Fragment>
            ))}

            <section id="pitanja" className="vodic-faq">
              <h2>Još pitanja</h2>
              <dl>
                {a.faq.map((f) => (
                  <div key={f.q}>
                    <dt>{f.q}</dt>
                    <dd>
                      <Text>{f.a}</Text>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            <p className="vodic-links">
              {a.links.map((l) => (
                <Link key={l.to} {...linkTo(l.to)} className="vodic-link">
                  {l.label} <ArrowRight aria-hidden="true" />
                </Link>
              ))}
            </p>

            <footer className="vodic-meta">
              {a.sources.length > 0 && (
                <p>
                  Izvori:{" "}
                  {a.sources.map((s, i) => (
                    <Fragment key={s.url}>
                      {i > 0 && ", "}
                      <a href={s.url} target="_blank" rel="noopener">
                        {s.name}
                      </a>
                    </Fragment>
                  ))}
                </p>
              )}
              <p>
                Priredio EXIT Denim, proizvođač farmerki iz Novog Pazara. Ažurirano{" "}
                <time dateTime={GUIDE_UPDATED}>{GUIDE_UPDATED_LABEL}</time>
              </p>
            </footer>
          </div>
        </div>

        {a.models && <Models path={a.models} />}

        <section className="vodic-related">
          <div className="vodic-wrap">
            <h2>Pročitajte i</h2>
            <ul>
              {related.map((r) => (
                <li key={r.slug}>
                  <Link to="/vodic-za-farmerke/$slug" params={{ slug: r.slug }}>
                    {r.q}
                  </Link>
                </li>
              ))}
            </ul>
            <nav aria-label="Prethodno i sledeće pitanje" className="vodic-pager">
              {prev ? (
                <Link to="/vodic-za-farmerke/$slug" params={{ slug: prev.slug }}>
                  <ArrowLeft aria-hidden="true" /> {prev.q}
                </Link>
              ) : (
                <span />
              )}
              {next && (
                <Link to="/vodic-za-farmerke/$slug" params={{ slug: next.slug }}>
                  {next.q} <ArrowRight aria-hidden="true" />
                </Link>
              )}
            </nav>
          </div>
        </section>
      </article>
    </Layout>
  );
}

/** Četiri prava modela iz kataloga; bez kataloga se deo ne prikazuje. */
function Models({ path }: { path: NonNullable<GuideArticle["models"]> }) {
  const { data } = useQuery(productsQuery());
  const page = landingByPath(path);
  const items = landingItems(page, data ?? [])
    .filter((p) => p.slug)
    .slice(0, 4);
  if (!items.length) return null;
  return (
    <section className="vodic-wrap vodic-models">
      <header>
        <h2>{page.h1} iz naše radionice</h2>
        <a href={page.path} className="vodic-link">
          Svi modeli <ArrowRight aria-hidden="true" />
        </a>
      </header>
      <div>
        {items.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}
