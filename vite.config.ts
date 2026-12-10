import path from "node:path";
import { defineConfig, loadEnv } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Standardna TanStack Start + Nitro postavka, bez ijednog paketa vezanog za platformu.
// Nitro sam prepoznaje Vercel, Netlify i Cloudflare Pages tokom build-a; za ostale
// ciljeve postavite NITRO_PRESET (npr. cloudflare-module ili node-server).
// Isti redosled imena kao src/integrations/supabase/env.ts (server), da pregledač i
// server uvek koriste istu bazu. Prihvata i imena koja upisuje Supabase integracija na Vercel-u.
const SUPABASE_URL_NAMES = ["VITE_SUPABASE_URL", "SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL"];
const SUPABASE_PUBLISHABLE_KEY_NAMES = [
  "VITE_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_PUBLISHABLE_KEY",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
];
const firstOf = (env: Record<string, string | undefined>, names: string[]) =>
  names.map((name) => env[name]).find((value) => Boolean(value));

// Na Vercel-u važe samo promenljive podešene na Vercel-u (Supabase integracija ih drži
// u skladu). Fajlovi .env se tamo ne čitaju, da pregledač i server nikad ne gađaju
// različite baze; .env u repou služi samo za lokalni rad.
const IGNORE_ENV_FILES = Boolean(process.env.VERCEL);

export default defineConfig(({ mode }) => {
  // Promenljive sa hostinga imaju prednost nad fajlovima .env / .env.local.
  // Serverske (bez VITE_ prefiksa) služe lokalnom `vite dev`; u produkciji ih postavlja
  // hosting i nikada ne ulaze u klijentski paket.
  if (!IGNORE_ENV_FILES) Object.assign(process.env, loadEnv(mode, process.cwd(), ""));

  // Javni par za kod u pregledaču (adresa baze i publishable ključ).
  const publicUrl = firstOf(process.env, SUPABASE_URL_NAMES);
  const publicKey = firstOf(process.env, SUPABASE_PUBLISHABLE_KEY_NAMES);
  if (publicUrl) process.env.VITE_SUPABASE_URL = publicUrl;
  if (publicKey) process.env.VITE_SUPABASE_PUBLISHABLE_KEY = publicKey;
  // Smanjene verzije fotografija postoje samo na Vercel-u (images ispod); kod ih tada koristi
  // za srcset (src/lib/image-urls.ts). Lokalno i na drugim hostinzima ide original.
  process.env.VITE_IMAGE_OPTIMIZER = process.env.VERCEL ? "vercel" : "";

  return {
    envDir: IGNORE_ENV_FILES ? false : undefined,
    server: { port: 3000 },
    // Isti CSS procesor koji je sajt koristio i do sada, da izgled ostane isti.
    css: { transformer: "lightningcss" },
    resolve: {
      alias: { "@": path.resolve(import.meta.dirname, "src") },
      dedupe: ["react", "react-dom", "@tanstack/react-query", "@tanstack/query-core"],
    },
    plugins: [
      tailwindcss(),
      tanstackStart({
        server: { entry: "server" },
        importProtection: {
          behavior: "error",
          client: { files: ["**/server/**"], specifiers: ["server-only"] },
        },
      }),
      nitro({
        // Na Vercel-u server radi u Frankfurtu: blizu kupaca u Srbiji i blizu baze
        // (Supabase, eu-central-1). Ostali hostinzi ovo zanemaruju.
        vercel: {
          functions: { regions: ["fra1"] },
          // Vercel Image Optimization (/_vercel/image): manje fotografije za telefon i
          // sličice. Samo naše slike (/img/p, /img/s, /media), bez upita u adresi; širine
          // moraju biti iste kao IMAGE_WIDTHS u src/lib/image-urls.ts. Imena fajlova se menjaju
          // sa svakom novom fotografijom, pa smanjena verzija sme da se čuva godinu dana. Vercel
          // broji novu transformaciju i kad istekne keš, pa bi se sa 30 dana iste fotografije
          // ponovo obrađivale svakog meseca (Hobby: 5.000 transformacija mesečno).
          config: {
            images: {
              sizes: [32, 96, 192, 384, 828, 1080, 1440],
              domains: [],
              // Vercel to podržava (Build Output API v3), a tip u Nitro-u ga još nema.
              // @ts-expect-error localPatterns nedostaje u Nitro tipu za Vercel config
              localPatterns: [
                { pathname: "^/img/[ps]/.+$", search: "" },
                { pathname: "^/media/.+$", search: "" },
              ],
              formats: ["image/webp"],
              minimumCacheTTL: 31536000,
            },
          },
        },
        // Fotografije u /media/ imaju stalna imena: pregledač ih čuva nedelju dana,
        // a u pozadini proverava da li ima novije verzije.
        routeRules: {
          "/media/**": {
            headers: { "cache-control": "public, max-age=604800, stale-while-revalidate=2592000" },
          },
        },
      }),
      viteReact(),
    ],
  };
});
