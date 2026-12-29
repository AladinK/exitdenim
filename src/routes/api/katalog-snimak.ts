import { createFileRoute } from "@tanstack/react-router";

// Javni katalog kao JSON, samo da ga CDN drži pri ruci: kad baza ne odgovori, server uzima
// poslednju sačuvanu kopiju odavde (catalog-snapshot.server.ts). Isti podaci koje vidi kupac.
export const Route = createFileRoute("/api/katalog-snimak")({
  server: {
    handlers: {
      GET: async () => {
        const { readCatalogForSnapshot } = await import("@/lib/products.functions");
        try {
          const products = await readCatalogForSnapshot();
          return Response.json(
            { products },
            {
              headers: {
                "Cache-Control": "public, max-age=0, must-revalidate",
                "Vercel-CDN-Cache-Control": "max-age=300, stale-while-revalidate=86400, stale-if-error=86400",
                "X-Robots-Tag": "noindex",
              },
            },
          );
        } catch {
          return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });
        }
      },
    },
  },
});
