import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  useTags,
  Asset,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { AuthProvider } from "@/hooks/useAuth";
import { CartProvider } from "@/hooks/useCart";
import { CartDrawer } from "@/components/CartDrawer";
import { SpinWheel } from "@/components/SpinWheel";
import { CookieBanner } from "@/components/CookieBanner";
import { hreflangLinks, langOf } from "@/lib/intl";
import { BRAND } from "@/lib/brand";
import { Layout } from "@/components/Layout";


// 404 u istom izgledu kao prodavnica (zaglavlje, korpa, podnožje), sa putem do modela.
function NotFoundComponent() {
  return (
    <Layout>
      <div className="container-x py-20 md:py-28 text-center">
        <p className="eyebrow">404</p>
        <h1 className="mt-3 text-3xl">Ova stranica ne postoji.</h1>
        <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">
          Adresa je možda pogrešno upisana ili je model premešten. Svi modeli su ovde:
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/katalog" className="btn-primary">Pogledajte sve modele</Link>
          <Link to="/jeans" className="btn-outline">Farmerke</Link>
          <Link to="/chino" className="btn-outline">Chino</Link>
          <Link to="/cargo" className="btn-outline">Cargo</Link>
        </div>
        <p className="mt-8 text-sm text-muted-foreground">
          Pomoć oko modela ili broja:{" "}
          <a href={BRAND.whatsapp} className="underline underline-offset-4">Viber/WhatsApp {BRAND.phoneLabel}</a>
        </p>
      </div>
    </Layout>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Greška pri učitavanju
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Pokušajte ponovo ili se vratite na početnu.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="btn-primary"
          >
            Pokušajte ponovo
          </button>
          <a href="/" className="btn-outline">
            Početna
          </a>
        </div>
      </div>
    </div>

  );
}

// Adresa baze dolazi iz podešavanja, pa preconnect prati projekat na koji je sajt povezan.
const SUPABASE_ORIGIN = import.meta.env.VITE_SUPABASE_URL as string | undefined;
// Podrazumevana slika za deljenje linka (WhatsApp, Viber, Facebook) na stranicama koje
// nemaju svoju: ista koju je sajt imao na Lovable-u (podešavanje projekta). Adresa mora
// biti puna, sa domenom.
const SHARE_IMAGE = `${BRAND.url}/media/exit-denim-social.webp`;

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: ({ matches }) => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#FAF9F6" },
      { name: "format-detection", content: "telephone=no" },
      { title: "EXIT Denim — muške farmerke, čino i kargo pantalone" },
      { name: "description", content: "Premijum muške farmerke, čino i kargo pantalone. Plaćanje pouzećem, dostava širom Srbije." },
      { property: "og:title", content: "EXIT Denim — muške farmerke, čino i kargo pantalone" },
      { property: "og:description", content: "Premijum muške farmerke, čino i kargo pantalone. Plaćanje pouzećem, dostava širom Srbije." },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "EXIT Denim" },
      { property: "og:locale", content: "sr_RS" },
      { property: "og:image", content: SHARE_IMAGE },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: SHARE_IMAGE },
      { name: "twitter:title", content: "EXIT Denim — muške farmerke, čino i kargo pantalone" },
      { name: "twitter:description", content: "Premijum muške farmerke, čino i kargo pantalone. Plaćanje pouzećem, dostava širom Srbije." },
      { name: "google-site-verification", content: "DCaQQtJo89Yh-fBlqH3zmXiNmuE9PQyNuRxoXLYY_DA" },
    ],
    links: [
      ...hreflangLinks(matches[matches.length - 1]?.pathname ?? ""),
      ...(SUPABASE_ORIGIN ? [{ rel: "preconnect", href: SUPABASE_ORIGIN }] : []),
      { rel: "stylesheet", href: appCss },
    ],
    scripts: [
      { children: "window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('consent','default',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted'});gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',wait_for_update:500,region:['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','IS','LI','NO','GB','CH','CA-QC']});" },
    ],


  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

/**
 * Isti tagovi kao <HeadContent />, samo drugim redom: JavaScript (modulepreload) ide poslednji i sa
 * niskim prioritetom, da na sporoj mreži ne uzima protok CSS-u i glavnoj fotografiji. Korpa i kasa
 * se crtaju tek u pregledaču (iz localStorage), pa tamo JavaScript zadržava običan prioritet.
 */
function Head() {
  const tags = useTags();
  const needsJs = useRouterState({ select: (s) => /^\/(kasa|korpa)\/?$/.test(s.location.pathname) });
  const isScript = (t: (typeof tags)[number]) => t.tag === "link" && t.attrs?.rel === "modulepreload";
  return [...tags.filter((t) => !isScript(t)), ...tags.filter(isScript)].map((t) => (
    <Asset key={JSON.stringify(t)} {...t} {...(isScript(t) && !needsJs ? { attrs: { ...t.attrs, fetchPriority: "low" } } : {})} />
  ));
}

function RootShell({ children }: { children: ReactNode }) {
  const lang = useRouterState({ select: (s) => langOf(s.location.pathname) });
  return (
    <html lang={lang === "sr" ? "sr-Latn" : lang}>
      <head>
        <Head />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

// Prodavnica koristi Arial; ova dva fonta trebaju samo administraciji i točku popusta. Zato njihov
// CSS stiže tek kad je strana učitana i ne zadržava prvi prikaz.
const FONTS_CSS =
  "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Archivo+Black&display=swap";

function useLateFonts() {
  useEffect(() => {
    const add = () => {
      if (document.querySelector("link[data-late-fonts]")) return;
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = FONTS_CSS;
      link.dataset.lateFonts = "";
      document.head.appendChild(link);
    };
    if (document.readyState === "complete") return add();
    window.addEventListener("load", add, { once: true });
    return () => window.removeEventListener("load", add);
  }, []);
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  useLateFonts();
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <CartProvider>
          <Outlet />
          <CartDrawer />
          <SpinWheel />
          <CookieBanner />
        </CartProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

