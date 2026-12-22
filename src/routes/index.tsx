import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { Layout } from "@/components/Layout";
import type { BundleGoal } from "@/components/BundleSelector";
import { HERO_PHOTO, HERO_POSTER, Hero } from "@/components/hero/Hero";
import { EcoProduction } from "@/components/EcoProduction";
import { HomeCollection } from "@/components/HomeCollection";
import { DenimEditorial } from "@/components/DenimEditorial";
import { CategorySlider } from "@/components/CategorySlider";
import { HomeFaq } from "@/components/HomeFaq";
import { HomeOffer } from "@/components/HomeOffer";
import { HomeCities } from "@/components/HomeCities";
import { Button } from "@/components/ui/button";
import { BRAND, BRAND_HISTORY_TEXT, EXPORT_TEXT, organizationSchema } from "@/lib/brand";
import { loadHome } from "@/lib/catalog-loader";
import { din, fitSummary, homeFaqSchema, homeQuestions, minPrice } from "@/lib/home-content";
import { productsQuery } from "@/lib/product-queries";
import { useSuspenseQuery } from "@tanstack/react-query";
import share from "@/assets/exit-muske-farmerke-kolekcija-share.jpg.asset.json";
import cargoStudio from "@/assets/exit-studio-cargo.webp.asset.json";

// Slika za deljenje mora imati punu adresu, inače je WhatsApp, Viber i Facebook ne prikažu.
const SHARE_IMAGE = `${BRAND.url}${share.url}`;
// Search Console (22. 12. 2026): skoro svi klikovi na početnu dolaze od ljudi koji traže EXIT
// („exit denim“, „exit fashion“, „exit online shop srbija“), pa ime ide prvo. „Muške farmerke“ cilja /jeans.
const TITLE = "EXIT Denim online shop | Domaće muške farmerke";

/** Sajt i početna kao povezani entiteti (WebSite → WebPage → Organization), sa naslovnom fotografijom. */
function homeWebsiteSchema(description: string) {
  const home = `${BRAND.url}/`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${BRAND.url}/#website`,
        name: BRAND.name,
        alternateName: ["EXIT", "exit.fashion"],
        url: home,
        inLanguage: "sr-Latn",
        publisher: { "@id": organizationSchema["@id"] },
      },
      {
        "@type": "WebPage",
        "@id": `${BRAND.url}/#webpage`,
        url: home,
        name: TITLE,
        description,
        inLanguage: "sr-Latn",
        isPartOf: { "@id": `${BRAND.url}/#website` },
        about: { "@id": organizationSchema["@id"] },
        primaryImageOfPage: {
          "@type": "ImageObject",
          url: `${BRAND.url}${HERO_PHOTO.url}`,
          width: HERO_PHOTO.width,
          height: HERO_PHOTO.height,
          caption: HERO_PHOTO.alt,
        },
      },
    ],
  };
}

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    const catalog = await loadHome(context.queryClient);
    // Cena i odgovori dolaze iz istog kataloga koji stranica prikazuje (i za FAQPage oznake).
    return { from: minPrice(catalog.products), questions: homeQuestions(catalog.products) };
  },
  head: ({ loaderData }) => {
    const from = loaderData?.from;
    const description = `Domaće muške farmerke iz Novog Pazara: regular slim, ravna nogavica, bootcut i slim.${from ? ` Od ${din(from)},` : ""} besplatna dostava i plaćanje pouzećem.`;
    return {
      meta: [
        { title: TITLE },
        { name: "description", content: description },
        { property: "og:title", content: TITLE },
        { property: "og:description", content: description },
        { property: "og:url", content: "https://www.exit.fashion/" },
        { property: "og:type", content: "website" },
        { property: "og:image", content: SHARE_IMAGE },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { name: "twitter:image", content: SHARE_IMAGE },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [
        { rel: "canonical", href: "https://www.exit.fashion/" },
        // Prvi kadar filma (po položaju ekrana) stiže pre ostalog.
        ...[HERO_POSTER.phone, HERO_POSTER.wide].map((poster) => ({
          rel: "preload",
          as: "image",
          href: poster.url,
          media: poster.media,
          fetchPriority: "high" as const,
        })),
      ],
      scripts: [
        { type: "application/ld+json", children: JSON.stringify(organizationSchema) },
        { type: "application/ld+json", children: JSON.stringify(homeWebsiteSchema(description)) },
        ...(loaderData?.questions.length ? [{ type: "application/ld+json", children: JSON.stringify(homeFaqSchema(loaderData.questions)) }] : []),
      ],
    };
  },
  component: HomePage,
});


function HomePage() {
  const { questions } = Route.useLoaderData();
  const { data: products } = useSuspenseQuery(productsQuery());
  const fits = fitSummary(products);
  const { from } = Route.useLoaderData();
  const [goal, setGoal] = useState<BundleGoal | null>(null);
  const pick = (next: BundleGoal) => {
    setGoal(next);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("modeli")?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
  };
  return (
    <Layout>
      <div className="exit-home bg-background">
        <Hero from={from} />
        {/* Odmah ispod naslovne (22. 12. 2026, za veću prodaju): ponuda za 2 i 3 para i ocena kupaca. */}
        <HomeOffer goal={goal} onPick={pick} />
        <HomeCollection goal={goal} onClearGoal={() => setGoal(1)} />
        <CategorySlider />
        <DenimEditorial />
        <section className="exit-cargo-story relative isolate overflow-hidden text-cover-foreground" aria-labelledby="cargo-story-title">
          <img src={cargoStudio.url} alt="Muške maslinastozelene EXIT džeparke sa bočnim džepovima, model u pokretu" width={900} height={945} loading="lazy" decoding="async" className="absolute inset-0 -z-20 h-full w-full object-cover" />
          <div className="exit-cargo-shade absolute inset-0 -z-10" aria-hidden="true" />
          <div className="px-5 md:px-12 py-8 md:py-12 flex h-full flex-col items-start justify-between">
            <p className="mono text-xs">02 / DŽEPARKE</p>
            <div><h2 id="cargo-story-title" className="text-4xl md:text-6xl text-cover-foreground">Sloboda<br />u pokretu.</h2><Button asChild variant="secondary" className="mt-6 rounded-none h-12"><Link to="/cargo">Pogledaj džeparke <ArrowRight /></Link></Button></div>
          </div>
        </section>
        <section className="exit-fit-note px-5 md:px-12 py-10 md:py-16 border-y border-border grid gap-8 md:grid-cols-[1.2fr_1fr] items-center">
          <div>
            <p className="text-xs text-muted-foreground mb-4">PRE NEGO ŠTO IZABEREŠ</p>
            <h2 className="text-3xl md:text-5xl leading-tight">Dobar izbor počinje<br /><span className="text-muted-foreground">pravom veličinom.</span></h2>
          </div>
          <div className="max-w-md md:justify-self-end">
            <p className="text-base leading-relaxed text-muted-foreground">Uzak ili opušten? Ravna ili šira nogavica? Pogledaj razliku između krojeva i izaberi veličinu koja ti odgovara.</p>
            {fits.length > 0 && (
              <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm" aria-label="Krojevi muških farmerki">
                {fits.map((f) => <li key={f.to}><Link to={f.to} className="underline underline-offset-4">{f.label}</Link></li>)}
              </ul>
            )}
            <Button asChild variant="link" className="mt-5 h-auto p-0 text-foreground"><Link to="/vodic-za-farmerke">Vodič za kroj i veličinu <ArrowRight /></Link></Button>
            <Link to="/kontakt" className="block mt-4 text-sm underline underline-offset-4 text-muted-foreground">Pitaj nas za savet</Link>
          </div>
        </section>
        <HomeCities />
        <EcoProduction />
        {/* Podaci o firmi i izrada za druge brendove su za poslovne kupce, pa idu pri dnu. */}
        <section className="px-5 md:px-12 py-10 md:py-16 border-t border-border grid gap-8 md:grid-cols-2">
          <div>
            <h2 className="text-3xl md:text-4xl">EXIT Denim. Novi Pazar, od 1991.</h2>
            <p className="mt-5 leading-relaxed text-muted-foreground">{BRAND_HISTORY_TEXT}</p>
          </div>
          <div>
            <p className="leading-relaxed text-muted-foreground">{EXPORT_TEXT}</p>
            <div className="mt-5 flex flex-wrap gap-5">
              <Button asChild variant="link" className="h-auto p-0"><Link to="/proizvodnja">O brendu i proizvodnji <ArrowRight /></Link></Button>
              <Button asChild variant="link" className="h-auto p-0"><Link to="/private-label">Izrada za firme i brendove <ArrowRight /></Link></Button>
            </div>
          </div>
        </section>
        <HomeFaq questions={questions} />
      </div>
    </Layout>
  );
}
