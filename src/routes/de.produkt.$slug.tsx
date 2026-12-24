import { createFileRoute } from "@tanstack/react-router";
import { IntlNotFound, IntlProduct, IntlShop } from "@/components/intl/IntlPages";
import { intlHead, intlProductHead } from "@/lib/intl-head";
import { loadIntlProduct } from "@/lib/intl-loader";

export const Route = createFileRoute("/de/produkt/$slug")({
  loader: ({ params, context }) => loadIntlProduct(context.queryClient, params.slug),
  head: ({ loaderData }) =>
    loaderData?.product ? intlProductHead("de", loaderData.product) : intlHead("de", "shop"),
  notFoundComponent: () => <IntlNotFound lang="de" />,
  component: Page,
});

function Page() {
  const { product } = Route.useLoaderData();
  return product ? <IntlProduct key={product.id} lang="de" product={product} /> : <IntlShop lang="de" />;
}
