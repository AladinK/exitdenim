import { createFileRoute } from "@tanstack/react-router";
import { Layout } from "@/components/Layout";
import { OrderGuide } from "@/components/guide/OrderGuide";
import { BRAND } from "@/lib/brand";
import { loadCatalog } from "@/lib/catalog-loader";
import { readGuide } from "@/lib/guide";

const TITLE = "Pomozi mi da izaberem farmerke | EXIT Denim";
const DESCRIPTION =
  "Izaberi kroj, model i broj i naruči farmerke u nekoliko dodira. Besplatna dostava u Srbiji, plaćanje kad paket stigne.";

// Vođena kupovina: dugme „Pomozi mi da izaberem“ ispod krojeva vodi ovde (vlasnik, 29. 12. 2026).
export const Route = createFileRoute("/izaberi")({
  validateSearch: readGuide,
  loader: ({ context }) => loadCatalog(context.queryClient),
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { name: "robots", content: "noindex, follow" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:url", content: `${BRAND.url}/izaberi` },
      {
        property: "og:image",
        content: `${BRAND.url}/media/exit-muske-farmerke-kolekcija-share.jpg`,
      },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Guide,
});

function Guide() {
  return (
    <Layout footer="compact">
      <OrderGuide search={Route.useSearch()} />
    </Layout>
  );
}
