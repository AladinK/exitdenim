import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { Layout } from "@/components/Layout";
import { BRAND, PRICE_LIST_TEXT, SIZE_EXCHANGE } from "@/lib/brand";
import { bundleSentence } from "@/lib/bundle-pricing";
import { cityPath, findCity, REMOVED_CITY_SLUGS, type CityPage } from "@/lib/gradovi";

// Gradske stranice „Muške farmerke <grad>“: online kupovina u Srbiji. Podaci i pravila su u
// src/lib/gradovi.ts; radnje se ovde ne pominju (spisak vidi samo odobren biznis nalog).

const isHome = (c: CityPage) => c.slug === "novi-pazar";

const titleFor = (c: CityPage) =>
  isHome(c)
    ? "Muške farmerke Novi Pazar | EXIT radionica od 1991."
    : `Muške farmerke ${c.name} | EXIT, besplatna dostava`;

const descriptionFor = (c: CityPage) =>
  isHome(c)
    ? "Muške farmerke iz Novog Pazara: EXIT radionica, Save Kovačevića 31b, od 1991. Veličine 31–40, proba uz najavu, ili online uz plaćanje pouzećem."
    : `EXIT muške farmerke za ${c.name}: veličine 31–40, poručite online, besplatna dostava i plaćanje pouzećem. Domaća izrada iz Novog Pazara od 1991.`;

const introFor = (c: CityPage) =>
  isHome(c)
    ? `EXIT muške farmerke šijemo u Novom Pazaru, u radionici u ulici ${BRAND.streetAddress}. Tu možete da probate kompletnu kolekciju u veličinama od 31 do 40, uz prethodnu najavu na ${BRAND.phoneLabel}, ili da poručite online uz besplatnu dostavu i plaćanje pouzećem.`
    : `EXIT muške farmerke za ${c.name} poručujete online na exit.fashion, u veličinama od 31 do 40. Dostava je besplatna, a plaćate kuriru kad paket stigne.`;

const faqFor = (c: CityPage) => [
  {
    q: `Gde u ${c.inName} mogu da kupim EXIT farmerke?`,
    a: isHome(c)
      ? `U EXIT radionici, ${BRAND.streetAddress}, uz najavu na ${BRAND.phoneLabel}, ili online na exit.fashion.`
      : `Najbrže online na exit.fashion, uz besplatnu dostavu na adresu. Ako želite da ih probate uživo, pišite nam na Viber ili WhatsApp, ${BRAND.phoneLabel}.`,
  },
  { q: "Koliko koštaju EXIT muške farmerke?", a: `${PRICE_LIST_TEXT} ${bundleSentence()}` },
  {
    q: "Koje veličine postoje?",
    a: "31, 32, 33, 34, 36, 38 i 40. Brojevi prate Levi's veličine: ako nosite Levi's, uzmite isti broj.",
  },
  {
    q: `Koliko košta dostava ${isHome(c) ? "u Novi Pazar" : `za ${c.name}`}?`,
    a: `Dostava po celoj Srbiji je besplatna, a plaćate kuriru pri preuzimanju. Zamena veličine je besplatna u roku od ${SIZE_EXCHANGE.days} dana.`,
  },
];

export const Route = createFileRoute("/muske-farmerke-{$grad}")({
  loader: ({ params }) => {
    if (REMOVED_CITY_SLUGS.includes(params.grad)) throw redirect({ to: "/prodajna-mesta", statusCode: 302 });
    const city = findCity(params.grad);
    if (!city) throw notFound();
    return { slug: city.slug };
  },
  head: ({ loaderData }) => {
    const city = loaderData ? findCity(loaderData.slug) : undefined;
    if (!city) return {};
    const url = `${BRAND.url}${cityPath(city.slug)}`;
    const title = titleFor(city);
    const description = descriptionFor(city);
    const faq = faqFor(city);
    const graph: Record<string, unknown>[] = [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: title,
        description,
        inLanguage: "sr-Latn",
        isPartOf: { "@id": `${BRAND.url}/#website` },
        about: { "@id": `${BRAND.url}/#organization` },
        publisher: { "@id": `${BRAND.url}/#organization` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Početna", item: `${BRAND.url}/` },
          { "@type": "ListItem", position: 2, name: city.name, item: url },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: faq.map(({ q, a }) => ({
          "@type": "Question",
          name: q,
          acceptedAnswer: { "@type": "Answer", text: a },
        })),
      },
    ];
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: url },
        { name: "twitter:card", content: "summary_large_image" },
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
  component: CityPageView,
});

function CityPageView() {
  const { slug } = Route.useLoaderData();
  const city = findCity(slug)!;
  const faq = faqFor(city);
  const near = city.near.map(findCity).filter((c): c is CityPage => !!c);

  return (
    <Layout>
      <section className="bg-foreground text-background">
        <div className="container-x py-16 md:py-24">
          <nav aria-label="Putanja" className="text-[11px] text-background/60">
            <Link to="/" className="hover:text-background">Početna</Link>
            <span aria-hidden="true"> › </span>
            <span className="text-background/85">{city.name}</span>
          </nav>
          <h1 className="mt-7 h1-editorial text-background">Muške farmerke u {city.inName}</h1>
          <p className="mt-6 max-w-2xl text-background/80 leading-relaxed">{introFor(city)}</p>
        </div>
      </section>

      <section className="section-pad">
        <div className="container-x mx-auto max-w-4xl">
          <div>
            <h2 className="eyebrow">EXIT i {city.name}</h2>
            <p className="mt-4 text-foreground/85 leading-relaxed">{city.local}</p>
          </div>

          <div className="mt-14">
            <h2 className="eyebrow">Koji kroj da izaberete</h2>
            <ul className="mt-4 space-y-2 text-foreground/85 leading-relaxed">
              <li><strong>Slim:</strong> uzak celom dužinom, prati liniju noge.</li>
              <li><strong>Regular Slim:</strong> više mesta u butini, sužava se ka dnu.</li>
              <li><strong>Relaxed:</strong> širok i opušten, za udobnost ceo dan.</li>
            </ul>
            <p className="mt-4 text-foreground/85 leading-relaxed">
              Brojevi prate Levi's veličine.{" "}
              <Link to="/vodic-za-farmerke" className="underline underline-offset-4">Vodič za kroj i veličinu</Link>
              {" · "}
              <Link to="/moj-kroj" className="underline underline-offset-4">Pronađite svoj broj</Link>
            </p>
          </div>

          <div className="mt-14">
            <h2 className="eyebrow">Poručite online {isHome(city) ? "u Novom Pazaru" : `za ${city.name}`}</h2>
              <ul className="mt-4 space-y-2 text-foreground/85 leading-relaxed">
                <li>Besplatna dostava na adresu, plaćanje pouzećem, bez kartice i avansa.</li>
                <li>Paket šaljemo za 1–2 radna dana, a kurir obično stiže dan ili dva kasnije.</li>
                <li>Zamena veličine je besplatna u roku od {SIZE_EXCHANGE.days} dana.</li>
              </ul>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/katalog" className="btn-outline">Pogledajte modele</Link>
              <a href={BRAND.whatsapp} className="btn-outline tabular-nums">{BRAND.phoneLabel}</a>
            </div>
          </div>

          <div className="mt-14">
            <h2 className="eyebrow">Česta pitanja</h2>
            <dl className="mt-4 space-y-5">
              {faq.map(({ q, a }) => (
                <div key={q}>
                  <dt className="font-semibold">{q}</dt>
                  <dd className="mt-1 text-foreground/80 leading-relaxed">{a}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="mt-14 border-t border-border pt-10">
            <h2 className="eyebrow">EXIT u drugim gradovima</h2>
            <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {near.map((n) => (
                <li key={n.slug}>
                  <Link to="/muske-farmerke-{$grad}" params={{ grad: n.slug }} className="underline underline-offset-4">
                    Muške farmerke {n.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </Layout>
  );
}
