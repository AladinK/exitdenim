import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Layout } from "@/components/Layout";
import { CreditGiftCard } from "@/components/CreditGift";
import { rememberCreditCode } from "@/hooks/useStoreCredit";
import { getCreditState } from "@/lib/store-credit.functions";
import { creditDate, dinars, normalizeCreditCode, type CreditState } from "@/lib/store-credit";

// Novčanik store kredita, otvara se linkom iz e-maila (/kredit/EXIT-XXXX-XXXX). Prikazuje
// stanje i rok, a kod pamti na ovom uređaju, pa ga kasa sama oduzima. Kod je tajna:
// stranica se ne indeksira i adresa se ne deli dalje.
export const Route = createFileRoute("/kredit/$code")({
  head: () => ({
    meta: [
      { title: "Vaš kredit — EXIT Denim" },
      { name: "description", content: "Stanje vašeg kredita u EXIT Denim prodavnici." },
      { name: "robots", content: "noindex, nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: CreditPage,
});

function CreditPage() {
  const { code: raw } = useParams({ from: "/kredit/$code" });
  const fetchState = useServerFn(getCreditState);
  const [state, setState] = useState<CreditState | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const code = normalizeCreditCode(raw);
    if (!code) {
      setState(null);
      return;
    }
    fetchState({ data: { code } })
      .then((s) => {
        setState(s);
        if (s) rememberCreditCode(code);
      })
      .catch(() => setFailed(true));
  }, [raw]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Layout footer="compact">
      <section className="container-x max-w-2xl py-12 md:py-16">
        <h1 className="text-3xl md:text-4xl">Vaš kredit</h1>
        {failed ? (
          <p className="mt-4 text-muted-foreground">
            Stanje trenutno ne može da se prikaže. Pokušajte ponovo za minut.
          </p>
        ) : state === undefined ? (
          <p className="mt-4 text-muted-foreground">Učitavam…</p>
        ) : state === null ? (
          <p className="mt-4 text-muted-foreground">
            Ne nalazimo ovaj kod. Proverite da li je link iz e-maila otvoren ceo.
          </p>
        ) : state.balance > 0 ? (
          <>
            <CreditGiftCard amount={state.balance} state="ready" expiresAt={state.nextExpiry} />
            {state.nextExpiry && state.nextExpiryAmount < state.balance && (
              <p className="mt-4 text-sm text-muted-foreground">
                Od toga {dinars(state.nextExpiryAmount)} važi do {creditDate(state.nextExpiry)}.
              </p>
            )}
            {state.pending > 0 && (
              <p className="mt-2 text-sm text-muted-foreground">
                Još {dinars(state.pending)} čeka da preuzmete paket.
              </p>
            )}
          </>
        ) : state.pending > 0 ? (
          <CreditGiftCard amount={state.pending} state="pending" />
        ) : (
          <>
            <p className="mt-4 text-muted-foreground">
              Na ovom računu trenutno nema kredita. Uz svaku kupovinu dobijate novi.
            </p>
            <Link to="/katalog" className="btn-primary mt-6 inline-flex">
              Pogledaj modele
            </Link>
          </>
        )}
      </section>
    </Layout>
  );
}
