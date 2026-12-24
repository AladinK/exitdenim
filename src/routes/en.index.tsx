import { createFileRoute } from "@tanstack/react-router";
import { IntlHome } from "@/components/intl/IntlPages";
import { loadCatalog } from "@/lib/catalog-loader";
import { intlHead } from "@/lib/intl-head";

export const Route = createFileRoute("/en/")({
  loader: async ({ context }) => { await loadCatalog(context.queryClient); },
  head: () => intlHead("en", "home"),
  component: () => <IntlHome lang="en" />,
});
