import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/pazarske-farmerke")({
  // Isti modeli kao na strani farmerki; tekst je na strani Novog Pazara (24. 12. 2026): trajno preusmerenje, da stari linkovi i Google pređu na novu adresu.
  beforeLoad: () => { throw redirect({ to: "/muske-farmerke-{$grad}", params: { grad: "novi-pazar" }, statusCode: 301 }); },
});
