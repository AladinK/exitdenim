import { createFileRoute } from "@tanstack/react-router";
import { IntlShop } from "@/components/intl/IntlPages";
import { loadCatalog } from "@/lib/catalog-loader";
import { intlHead } from "@/lib/intl-head";

export const Route = createFileRoute("/de/shop")({
  loader: async ({ context }) => { await loadCatalog(context.queryClient); },
  head: () => intlHead("de", "shop"),
  component: () => <IntlShop lang="de" />,
});
