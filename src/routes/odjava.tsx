import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Layout } from "@/components/Layout";
import { BRAND } from "@/lib/brand";
import { unsubscribeReminder } from "@/lib/member-mail.functions";

// Odjava sa mejla podsetnika za 20%. Programi za poštu sami otvaraju linkove da ih provere,
// pa otvaranje strane ne menja ništa: odjavljuje tek dugme.

export const Route = createFileRoute("/odjava")({
  validateSearch: (s: Record<string, unknown>) => ({
    u: s.u == null ? "" : String(s.u),
    k: s.k == null ? "" : String(s.k),
  }),
  head: () => ({
    meta: [
      { title: "Odjava sa podsetnika | EXIT Denim" },
      { name: "robots", content: "noindex" },
      // Link nosi potpis naloga, pa se adresa strane ne šalje drugim sajtovima.
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: Page,
});

function Page() {
  const { u, k } = Route.useSearch();
  const send = useServerFn(unsubscribeReminder);
  const [state, setState] = useState<"start" | "busy" | "ok" | "neispravno" | "greska">(
    u && k ? "start" : "neispravno",
  );
  const submit = async () => {
    setState("busy");
    try {
      setState((await send({ data: { u, k } })).result);
    } catch {
      setState("greska");
    }
  };
  const mail = (
    <a className="underline" href={`mailto:${BRAND.email}`}>
      {BRAND.email}
    </a>
  );

  return (
    <Layout>
      <section className="mx-auto max-w-md px-5 py-20 text-foreground" aria-live="polite">
        {state === "ok" ? (
          <>
            <h1 className="text-3xl font-semibold">Podsetnik je isključen</h1>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Više ti ne šaljemo mejl podsetnik za 20%. Nalog i popust ostaju isti.
            </p>
            <Link to="/katalog" className="btn-outline mt-6 inline-flex">
              Pogledaj farmerke
            </Link>
          </>
        ) : state === "neispravno" ? (
          <>
            <h1 className="text-3xl font-semibold">Link za odjavu nije ispravan</h1>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Otvori link iz poslednjeg mejla koji smo ti poslali, ili nam piši na {mail} i
              odjavićemo te.
            </p>
          </>
        ) : (
          <>
            <h1 className="text-3xl font-semibold">Odjava sa podsetnika</h1>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Isključuje se samo mejl podsetnik za 20%. Nalog i popust ostaju isti.
            </p>
            {state === "greska" ? (
              <p className="mt-4 text-sm" role="alert">
                Odjava nije uspela. Pokušaj ponovo ili nam piši na {mail}.
              </p>
            ) : null}
            <button className="btn-primary mt-6" onClick={submit} disabled={state === "busy"}>
              {state === "busy" ? "Odjavljujem..." : "Odjavi me"}
            </button>
          </>
        )}
      </section>
    </Layout>
  );
}
