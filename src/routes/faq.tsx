import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/faq")({
  // Ista pitanja su u vodiču, deo „Kupovina“ (24. 12. 2026): trajno preusmerenje, da stari linkovi i Google pređu na novu adresu.
  beforeLoad: () => { throw redirect({ to: "/vodic-za-farmerke", hash: "kupovina", statusCode: 301 }); },
});
