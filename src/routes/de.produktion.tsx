import { createFileRoute } from "@tanstack/react-router";
import { GermanProduction } from "@/components/intl/IntlPages";
import { intlHead } from "@/lib/intl-head";

export const Route = createFileRoute("/de/produktion")({
  head: () => intlHead("de", "production"),
  component: GermanProduction,
});
