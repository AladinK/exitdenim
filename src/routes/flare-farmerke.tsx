import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/flare-farmerke")({
  // Flare ne šijemo; najbliže su široke farmerke (24. 12. 2026): trajno preusmerenje, da stari linkovi i Google pređu na novu adresu.
  beforeLoad: () => { throw redirect({ to: "/wide-flare", statusCode: 301 }); },
});
