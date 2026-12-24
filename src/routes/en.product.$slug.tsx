import { createFileRoute } from "@tanstack/react-router";
import { IntlNotFound, IntlProduct, IntlShop } from "@/components/intl/IntlPages";
import { intlHead, intlProductHead } from "@/lib/intl-head";
import { loadIntlProduct } from "@/lib/intl-loader";

export const Route = createFileRoute("/en/product/$slug")({
  loader: ({ params, context }) => loadIntlProduct(context.queryClient, params.slug),
  head: ({ loaderData }) =>
    loaderData?.product ? intlProductHead("en", loaderData.product) : intlHead("en", "shop"),
  notFoundComponent: () => <IntlNotFound lang="en" />,
  component: Page,
});

function Page() {
  const { product } = Route.useLoaderData();
  return product ? <IntlProduct key={product.id} lang="en" product={product} /> : <IntlShop lang="en" />;
}
