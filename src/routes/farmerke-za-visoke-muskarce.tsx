import { createFileRoute } from "@tanstack/react-router";
import { CategoryLanding, landingHead } from "@/components/CategoryLanding";
import { landingByPath } from "@/lib/landing-pages";
import { loadCatalog } from "@/lib/catalog-loader";

const page = landingByPath("/farmerke-za-visoke-muskarce");

export const Route = createFileRoute("/farmerke-za-visoke-muskarce")({
  loader: ({ context }) => loadCatalog(context.queryClient),
  head: ({ loaderData }) => landingHead(page, loaderData),
  component: () => <CategoryLanding page={page} />,
});
