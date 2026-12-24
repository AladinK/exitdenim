import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { BRAND, BRAND_HISTORY_TEXT } from "@/lib/brand";
import {
  GUIDE,
  GUIDE_COUNT,
  GUIDE_UPDATED,
  guidePath,
  loadGuideArticle,
  plainText,
} from "@/lib/vodic";

// Ceo vodič kao jedan Markdown tekst, za AI alate (llms.txt upućuje ovde).
export const Route = createFileRoute("/llms-full.txt")({
  server: {
    handlers: {
      GET: async () => {
        const out = [
          `# EXIT Denim: vodič za muške farmerke`,
          `> ${BRAND_HISTORY_TEXT}`,
          `${GUIDE_COUNT} pitanja i odgovora na srpskom. Ažurirano ${GUIDE_UPDATED}. Izvor: ${BRAND.url}/vodic-za-farmerke`,
        ];
        for (const section of GUIDE) {
          out.push(`## ${section.title}`);
          const articles = await Promise.all(section.items.map((i) => loadGuideArticle(i.slug)));
          for (const a of articles) {
            if (!a) continue;
            out.push(
              `### ${a.q}`,
              `URL: ${BRAND.url}${guidePath(a.slug)}`,
              a.answer,
              a.key.map((k) => `- ${k}`).join("\n"),
            );
            for (const b of a.blocks) {
              out.push(`#### ${b.h}`, ...(b.p ?? []).map(plainText));
              if (b.list) out.push(b.list.map((l) => `- ${plainText(l)}`).join("\n"));
              if (b.table) {
                const row = (r: string[]) => `| ${r.map(plainText).join(" | ")} |`;
                out.push(
                  [
                    row(b.table.head),
                    row(b.table.head.map(() => "---")),
                    ...b.table.rows.map(row),
                  ].join("\n"),
                );
              }
            }
            for (const f of a.faq) out.push(`**${f.q}** ${plainText(f.a)}`);
            if (a.sources.length)
              out.push(`Izvori: ${a.sources.map((s) => `${s.name} (${s.url})`).join("; ")}`);
          }
        }
        return new Response(out.join("\n\n") + "\n", {
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
            "X-Robots-Tag": "noindex",
          },
        });
      },
    },
  },
});
