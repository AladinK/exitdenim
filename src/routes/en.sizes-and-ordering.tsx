import { createFileRoute } from "@tanstack/react-router";
import { IntlHelp } from "@/components/intl/IntlPages";
import { intlHead } from "@/lib/intl-head";

export const Route = createFileRoute("/en/sizes-and-ordering")({
  head: () => intlHead("en", "help"),
  component: () => <IntlHelp lang="en" />,
});
