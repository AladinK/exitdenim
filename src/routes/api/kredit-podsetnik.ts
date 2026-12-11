import { createFileRoute } from "@tanstack/react-router";

// Dnevni posao za store kredit (Vercel Cron, vite.config.ts): kupcima šalje "kredit je
// spreman" kad tu poruku još nisu dobili i podsetnik pred istek. Vercel sam šalje zaglavlje
// Authorization: Bearer <CRON_SECRET>; bez te tajne na hostingu ruta ne radi ništa, da je
// niko spolja ne bi pokretao.

export const Route = createFileRoute("/api/kredit-podsetnik")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const secret = process.env.CRON_SECRET;
        if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
          return new Response("Unauthorized", { status: 401 });
        }
        try {
          const { runCreditMessages } = await import("@/lib/store-credit.server");
          const result = await runCreditMessages();
          console.log("[kredit] dnevni posao:", JSON.stringify(result));
          return Response.json(result, { headers: { "Cache-Control": "no-store" } });
        } catch (error) {
          console.error("[kredit] dnevni posao nije uspeo:", error);
          return new Response("Error", { status: 500 });
        }
      },
    },
  },
});
