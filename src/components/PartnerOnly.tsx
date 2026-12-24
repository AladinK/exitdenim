import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Lock } from "lucide-react";
import { Layout } from "@/components/Layout";
import { useAuth } from "@/hooks/useAuth";
import { BRAND } from "@/lib/brand";
import type { StoreNetwork } from "@/lib/radnje";
import { getStoreNetwork } from "@/lib/radnje.functions";

/**
 * Spisak butika i strane radnji vidi samo odobren biznis nalog (vlasnik, 24. 12. 2026). Podaci
 * stižu tek posle provere na serveru, pa ih nema ni u HTML-u ni u kodu koji dobija gost.
 */
export function PartnerOnly({
  path,
  children,
}: {
  /** Kuda da vrati posle prijave. */
  path: string;
  children: (network: StoreNetwork) => ReactNode;
}) {
  const { user, loading } = useAuth();
  const load = useServerFn(getStoreNetwork);
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["store-network", user?.id],
    queryFn: () => load({}),
    enabled: Boolean(user),
    staleTime: 5 * 60_000,
    retry: 1,
  });

  if (user && data?.access === "approved") return <>{children(data.network)}</>;

  const checking = loading || (Boolean(user) && isPending);
  const title = checking
    ? "Proveravamo vaš nalog"
    : isError
      ? "Spisak se nije učitao"
      : !user
        ? "Spisak butika je za partnere"
        : data?.access === "rejected"
          ? "Biznis nalog nije odobren"
          : "Potreban je odobren biznis nalog";
  const text = checking
    ? "Samo trenutak."
    : isError
      ? "Proverite vezu i pokušajte ponovo."
      : !user
        ? "EXIT butike, adrese i kontakte vidite kad se prijavite na svoj biznis nalog."
        : data?.access === "rejected"
          ? "Za više informacija pišite nam na Viber ili WhatsApp."
          : "Prijavljeni ste, ali ovaj nalog još nije odobren kao biznis nalog. Čim ga odobrimo, ovde vidite spisak i stranice butika.";

  return (
    <Layout>
      <section className="section-pad">
        <div className="container-x mx-auto max-w-2xl" aria-live="polite">
          <Lock className="h-6 w-6" aria-hidden="true" />
          <h1 className="mt-5 text-3xl md:text-4xl leading-tight">{title}</h1>
          <p className="mt-4 text-foreground/80 leading-relaxed">{text}</p>
          {!checking && (
            <div className="mt-7 flex flex-wrap gap-3">
              {isError ? (
                <button type="button" className="btn-primary" onClick={() => refetch()}>
                  Pokušaj ponovo
                </button>
              ) : !user ? (
                <>
                  <Link to="/auth" search={{ redirect: path }} className="btn-primary">
                    Prijavi se
                  </Link>
                  <Link to="/postani-partner" className="btn-outline">
                    Postani partner
                  </Link>
                </>
              ) : (
                <a href={BRAND.whatsapp} className="btn-primary tabular-nums">
                  Pišite nam: {BRAND.phoneLabel}
                </a>
              )}
            </div>
          )}
          {!checking && (
            <div className="mt-12 border-t border-border pt-8">
              <h2 className="text-lg font-semibold">Kupujete farmerke za sebe?</h2>
              <p className="mt-2 text-foreground/80 leading-relaxed">
                Poručite ovde: dostava u Srbiji je besplatna, a plaćate kuriru. Ako želite da ih
                probate uživo, pišite nam na{" "}
                <a href={BRAND.whatsapp} className="underline underline-offset-4 tabular-nums">
                  {BRAND.phoneLabel}
                </a>
                .
              </p>
              <Link to="/katalog" className="btn-outline mt-5 inline-flex">
                Pogledajte modele
              </Link>
            </div>
          )}
        </div>
      </section>
    </Layout>
  );
}
