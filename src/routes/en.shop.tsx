import { createFileRoute } from "@tanstack/react-router";
import { IntlShop } from "@/components/intl/IntlPages";
import { loadCatalog } from "@/lib/catalog-loader";
import { intlHead } from "@/lib/intl-head";

export const Route = createFileRoute("/en/shop")({
  loader: async ({ context }) => { await loadCatalog(context.queryClient); },
  head: () => intlHead("en", "shop"),
  component: () => <IntlShop lang="en" />,
});
