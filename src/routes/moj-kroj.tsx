import { createFileRoute } from "@tanstack/react-router";
import { KrojFinder } from "@/components/finder/KrojFinder";
import { Layout } from "@/components/Layout";
import { BRAND } from "@/lib/brand";
import { loadCatalog } from "@/lib/catalog-loader";

const TITLE = "Pronađite svoj broj i kroj farmerki | EXIT Denim";
const DESCRIPTION =
  "Upišite visinu i težinu, ili broj sa etikete farmerki koje vam stoje, i za deset sekundi vidite svoj EXIT broj, kroj i modele u tom broju. Besplatna zamena broja, plaćanje pouzećem.";
const URL = `${BRAND.url}/moj-kroj`;

// Birač „Pronađi svoj kroj“: dugme sa naslovne vodi ovde (vlasnik, 15. 12. 2026).
export const Route = createFileRoute("/moj-kroj")({
  loader: ({ context }) => loadCatalog(context.queryClient),
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: URL },
      { property: "og:image", content: `${BRAND.url}/media/exit-muske-farmerke-kolekcija-share.jpg` },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: URL }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Početna", item: `${BRAND.url}/` },
            { "@type": "ListItem", position: 2, name: "Pronađite svoj broj", item: URL },
          ],
        }),
      },
    ],
  }),
  component: () => (
    <Layout>
      <KrojFinder />
    </Layout>
  ),
});
