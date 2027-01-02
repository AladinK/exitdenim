import { createFileRoute } from "@tanstack/react-router";

// Mejl podsetnik za 20% uz nalog.
//   GET  /api/podsetnik          dnevno pokretanje (Vercel cron, vite.config.ts); vraća samo brojeve
//   POST /api/podsetnik?u=&k=    odjava jednim klikom iz programa za poštu (List-Unsubscribe)
// Slanje je isključeno dok ga vlasnik ne uključi u administraciji, a radi samo na produkciji.

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

async function serverParts() {
  const [{ supabaseAdmin }, { requireAdminConfig }, server] = await Promise.all([
    import("@/integrations/supabase/client.server"),
    import("@/integrations/supabase/env"),
    import("@/lib/member-mail.server"),
  ]);
  return { sb: supabaseAdmin, secret: requireAdminConfig().key, server };
}

export const Route = createFileRoute("/api/podsetnik")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        // Neki programi link za odjavu samo otvore: tada vode na stranu sa dugmetom.
        const url = new URL(request.url);
        if (url.searchParams.has("u")) {
          return new Response(null, {
            status: 302,
            headers: { Location: `/odjava${url.search}`, "Cache-Control": "no-store" },
          });
        }
        const cronSecret = process.env.CRON_SECRET;
        if (cronSecret && request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
          return json({ greska: "Nije dozvoljeno." }, 401);
        }
        if (process.env.VERCEL_ENV !== "production") return json({ ukljuceno: false });
        try {
          const [{ sb, secret, server }, { sendTemplateEmail }] = await Promise.all([
            serverParts(),
            import("@/lib/email-templates/send-email"),
          ]);
          return json(
            await server.runReminders({
              sb,
              secret,
              send: sendTemplateEmail,
              mailReady: Boolean(process.env.RESEND_API_KEY),
              pauseMs: 600,
            }),
          );
        } catch (error) {
          console.error(
            "[podsetnik 20%] pokretanje nije uspelo:",
            error instanceof Error ? error.message : "nepoznata greška",
          );
          return json({ greska: "Pokretanje nije uspelo." }, 500);
        }
      },
      POST: async ({ request }) => {
        const { searchParams } = new URL(request.url);
        try {
          const { sb, secret, server } = await serverParts();
          const result = await server.unsubscribe(
            sb,
            secret,
            searchParams.get("u") ?? "",
            searchParams.get("k") ?? "",
          );
          return json(
            { odjava: result },
            result === "ok" ? 200 : result === "neispravno" ? 400 : 500,
          );
        } catch {
          console.error("[podsetnik 20%] odjava nije uspela.");
          return json({ odjava: "greska" }, 500);
        }
      },
    },
  },
});
