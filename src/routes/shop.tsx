import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/shop")({
  // Stara adresa kataloga: trajno preusmerenje (301), da linkovi i pretraživači pređu na /katalog.
  beforeLoad: () => { throw redirect({ to: "/katalog", statusCode: 301 }); },
});
