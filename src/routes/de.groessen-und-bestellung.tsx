import { createFileRoute } from "@tanstack/react-router";
import { IntlHelp } from "@/components/intl/IntlPages";
import { intlHead } from "@/lib/intl-head";

export const Route = createFileRoute("/de/groessen-und-bestellung")({
  head: () => intlHead("de", "help"),
  component: () => <IntlHelp lang="de" />,
});
