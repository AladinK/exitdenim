import { createFileRoute } from "@tanstack/react-router";
import { IntlHome } from "@/components/intl/IntlPages";
import { loadCatalog } from "@/lib/catalog-loader";
import { intlHead } from "@/lib/intl-head";

export const Route = createFileRoute("/de/")({
  loader: async ({ context }) => { await loadCatalog(context.queryClient); },
  head: () => intlHead("de", "home"),
  component: () => <IntlHome lang="de" />,
});
