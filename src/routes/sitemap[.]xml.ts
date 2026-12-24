import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { absoluteUrl, publicImageUrl } from "@/lib/image-urls";
import { LANDING_PAGES, landingHasModels } from "@/lib/landing-pages";
import { CITY_PAGES, cityPath, storePath } from "@/lib/gradovi";
import { storeMedia } from "@/lib/radnje-foto";
import { INTL_PATHS, intlProductPath } from "@/lib/intl";
import { GUIDE_ITEMS, GUIDE_PHOTOS, GUIDE_UPDATED, guideImage, guidePath } from "@/lib/vodic";
import hero from "@/assets/exit-muske-farmerke-kolekcija.webp.asset.json";
import cityDenim from "@/assets/exit-city-denim.webp.asset.json";
import studioDenim from "@/assets/exit-studio-denim.webp.asset.json";
import straightDenim from "@/assets/exit-straight-denim.webp.asset.json";
import studioCargo from "@/assets/exit-studio-cargo.webp.asset.json";

const BASE_URL = "https://www.exit.fashion";

/** Prave fotografije brenda na početnoj (naslovna, uređivački deo, džeparke), za Google slike. */
const HOME_IMAGES = [hero, cityDenim, studioDenim, straightDenim, studioCargo].map(
  (asset) => `${BASE_URL}${asset.url}`,
);

interface SitemapEntry {
  path: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
  lastmod?: string;
  /** Apsolutne adrese fotografija (Google slike). */
  images?: string[];
}

const xmlEscape = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const entries: SitemapEntry[] = [
          { path: "/", changefreq: "weekly", priority: "1.0", images: HOME_IMAGES },
          { path: "/katalog", changefreq: "weekly", priority: "0.9" },
        ];
        const rest: SitemapEntry[] = [
          { path: "/postani-partner", changefreq: "monthly", priority: "0.8" },
          { path: "/proizvodnja", changefreq: "monthly", priority: "0.6" },
          { path: "/private-label", changefreq: "monthly", priority: "0.8" },
          ...[...Object.values(INTL_PATHS.en), ...Object.values(INTL_PATHS.de)].map((path) => ({
            path,
            changefreq: "weekly" as const,
            priority: "0.6",
          })),
          { path: "/en/private-label", changefreq: "monthly", priority: "0.8" },
          { path: "/media-kit", changefreq: "monthly", priority: "0.5" },
          { path: "/faq", changefreq: "monthly", priority: "0.6" },
          { path: "/uslovi-kupovine", changefreq: "yearly", priority: "0.4" },
          {
            path: "/vodic-za-farmerke",
            changefreq: "weekly",
            priority: "0.9",
            lastmod: GUIDE_UPDATED,
            images: [`${BASE_URL}${GUIDE_PHOTOS.kontejneri.src}`],
          },
          ...GUIDE_ITEMS.map((i) => ({
            path: guidePath(i.slug),
            changefreq: "monthly" as const,
            priority: i.section === "kupovina" ? "0.5" : "0.7",
            lastmod: GUIDE_UPDATED,
            images: [guideImage(i.slug)],
          })),
          { path: "/moj-kroj", changefreq: "monthly", priority: "0.8" },
          { path: "/exit-ili-levis", changefreq: "monthly", priority: "0.7" },
          { path: "/prodajna-mesta", changefreq: "monthly", priority: "0.7" },
          ...CITY_PAGES.map((c) => ({
            path: cityPath(c.slug),
            changefreq: "monthly" as const,
            priority: "0.7",
          })),
          ...CITY_PAGES.flatMap((c) => c.stores).map((st) => ({
            path: storePath(st.slug),
            changefreq: "monthly" as const,
            priority: "0.7",
            images: storeMedia(st.slug)?.photos.map((p) => `${BASE_URL}${p.src}`),
          })),
          { path: "/kontakt", changefreq: "monthly", priority: "0.5" },
        ];
        // Bez baze ne šaljemo krnju mapu sajta: pretraživač bi zaključio da su proizvodi
        // uklonjeni. Status 503 mu kaže da proba kasnije i zadrži ono što već zna.
        try {
          const { createPublicServerClient } =
            await import("@/integrations/supabase/client.server");
          const { data, error } = await createPublicServerClient()
            .from("products_public")
            .select("slug, updated_at, image_url, gallery, fit, category, color, description")
            .eq("active", true);
          if (error) throw new Error(error.message);
          const rows = data ?? [];
          // Stranice kroja ulaze u mapu tek kad imaju bar jedan model u prodaji (prazne su noindex).
          entries.push(
            ...LANDING_PAGES.filter((page) => landingHasModels(page, rows)).map((page) => ({
              path: page.path,
              changefreq: "weekly" as const,
              priority: "0.9",
            })),
            ...rest,
          );
          for (const p of rows) {
            if (!p.slug) continue;
            const gallery = Array.isArray(p.gallery)
              ? p.gallery.filter((g): g is string => typeof g === "string")
              : [];
            const images = [p.image_url, ...gallery]
              .map((src) => absoluteUrl(publicImageUrl(src, "p"), BASE_URL))
              .filter((src, i, all): src is string => !!src && all.indexOf(src) === i);
            entries.push({
              path: `/proizvod/${p.slug}`,
              changefreq: "weekly",
              priority: "0.8",
              lastmod: p.updated_at?.slice(0, 10),
              images,
            });
            for (const lang of ["en", "de"] as const) {
              entries.push({
                path: intlProductPath(lang, p.slug),
                changefreq: "weekly",
                priority: "0.5",
                lastmod: p.updated_at?.slice(0, 10),
              });
            }
          }
        } catch (e) {
          console.error("[sitemap] proizvodi nisu učitani:", e);
          return new Response("Sitemap is temporarily unavailable", {
            status: 503,
            headers: { "Retry-After": "600", "Cache-Control": "no-store" },
          });
        }

        const urls = entries.map((e) =>
          [
            `  <url>`,
            `    <loc>${BASE_URL}${e.path}</loc>`,
            e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : null,
            e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
            e.priority ? `    <priority>${e.priority}</priority>` : null,
            ...(e.images ?? []).map(
              (src) => `    <image:image><image:loc>${xmlEscape(src)}</image:loc></image:image>`,
            ),
            `  </url>`,
          ]
            .filter(Boolean)
            .join("\n"),
        );

        const xml = [
          `<?xml version="1.0" encoding="UTF-8"?>`,
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">`,
          ...urls,
          `</urlset>`,
        ].join("\n");

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
