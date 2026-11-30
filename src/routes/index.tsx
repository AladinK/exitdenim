import { createFileRoute } from "@tanstack/react-router";
import { Layout } from "@/components/Layout";
import { HomeCollection } from "@/components/HomeCollection";
import { HomeCategories } from "@/components/home/HomeCategories";
import { HomeFaq } from "@/components/home/HomeFaq";
import { HomeFits } from "@/components/home/HomeFits";
import { HERO_IMAGES, HomeHero } from "@/components/home/HomeHero";
import { HomeStory } from "@/components/home/HomeStory";
import { BRAND, organizationSchema } from "@/lib/brand";
import { loadHome } from "@/lib/catalog-loader";
import { din, homeFaqSchema, homeQuestions, minPrice } from "@/lib/home-content";
import share from "@/assets/exit-concrete-trio-share.jpg.asset.json";

// Slika za deljenje mora imati punu adresu, inače je WhatsApp, Viber i Facebook ne prikažu.
const SHARE_IMAGE = `${BRAND.url}${share.url}`;
const TITLE = "Muške farmerke proizvedene u Srbiji | EXIT Denim";

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    const catalog = await loadHome(context.queryClient);
    // Odgovori i cene dolaze iz istog kataloga koji stranica prikazuje (i za FAQPage oznake).
    return { from: minPrice(catalog.products), questions: homeQuestions(catalog.products) };
  },
  head: ({ loaderData }) => {
    const from = loaderData?.from;
    const description = `Muške farmerke iz naše fabrike u Novom Pazaru: slim, regular slim, relaxed i bootcut kroj${from ? `, od ${din(from)}` : ""}. Besplatna dostava i plaćanje pouzećem.`;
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
        {
          rel: "preload",
          as: "image",
          href: HERO_IMAGES.wide,
          media: `(min-width: ${HERO_IMAGES.wideFrom}px)`,
          fetchPriority: "high",
        },
        {
          rel: "preload",
          as: "image",
          href: HERO_IMAGES.phone,
          media: `(max-width: ${HERO_IMAGES.wideFrom - 1}px)`,
          fetchPriority: "high",
        },
      ],
      scripts: [
        { type: "application/ld+json", children: JSON.stringify(organizationSchema) },
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "EXIT Denim",
            url: "https://www.exit.fashion/",
            inLanguage: "sr-Latn",
          }),
        },
        ...(loaderData?.questions.length
          ? [
              {
                type: "application/ld+json",
                children: JSON.stringify(homeFaqSchema(loaderData.questions)),
              },
            ]
          : []),
      ],
    };
  },
  component: HomePage,
});

function HomePage() {
  const { questions } = Route.useLoaderData();
  return (
    <Layout>
      <div className="exit-home">
        <HomeHero />
        <HomeCollection />
        <HomeCategories />
        <HomeFits />
        <HomeStory />
        <HomeFaq questions={questions} />
      </div>
    </Layout>
  );
}
