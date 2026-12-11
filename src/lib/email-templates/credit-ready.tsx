import * as React from "react";
import type { TemplateEntry } from "./registry";
import { din, firstName, type EmailProduct } from "./format";
import { CreditGift, Footer, Header, Hero, Recommendations, Shell } from "./ui";

// Store kredit: "spreman je" (kupac preuzeo paket) i "uskoro ističe" (podsetnik pred istek).
// Šalje ih sajt sam: prvi kad vlasnik označi porudžbinu kao isporučenu (ili jednom dnevno
// kao rezerva), drugi jednom dnevno, nekoliko dana pre isteka.

interface Props {
  name?: string;
  amount?: number;
  /** Datum isteka, napisan za kupca ("10. januara"). */
  expiresOn?: string | null;
  /** Link ka novčaniku, /kredit/<kod>. */
  href?: string | null;
  recommendations?: EmailProduct[];
}

function CreditReady({ name, amount = 0, expiresOn, href, recommendations }: Props) {
  const first = firstName(name);
  const campaign = "kredit-spreman";
  return (
    <Shell preview={`${din(amount)} za bilo koji model${expiresOn ? `, do ${expiresOn}` : ""}.`}>
      <Header campaign={campaign} />
      <Hero
        title={`${first ? `${first}, imaš` : "Imaš"} ${din(amount)} kod nas`}
        lead="Paket je stigao, a ovo je naš poklon za sledeću kupovinu: troši ga kao gotovinu."
      />
      <CreditGift amount={amount} state="ready" expiresOn={expiresOn} href={href} />
      <Recommendations
        products={recommendations}
        title="Ideje za tvoj kredit"
        campaign={campaign}
      />
      <Footer campaign={campaign} />
    </Shell>
  );
}

function CreditReminder({ name, amount = 0, expiresOn, href, recommendations }: Props) {
  const first = firstName(name);
  const campaign = "kredit-istice";
  return (
    <Shell preview={`Važi još do ${expiresOn ?? "uskoro"}. Posle toga nestaje.`}>
      <Header campaign={campaign} />
      <Hero
        title={`${first ? `${first}, tvojih` : "Tvojih"} ${din(amount)} ističe ${expiresOn ? expiresOn : "uskoro"}`}
        lead="Šteta da propadnu. Izaberi model i kasa ih sama oduzme od cene."
      />
      <CreditGift amount={amount} state="reminder" expiresOn={expiresOn} href={href} />
      <Recommendations
        products={recommendations}
        title="Modeli koji su sad na stanju"
        campaign={campaign}
      />
      <Footer campaign={campaign} />
    </Shell>
  );
}

const PREVIEW = {
  name: "Marko Petrović",
  amount: 599,
  expiresOn: "10. januara",
  href: "https://www.exit.fashion/kredit/EXIT-7KQ3-M9PX",
};

export const readyTemplate = {
  component: CreditReady,
  subject: (d: Record<string, unknown>) =>
    `Imaš ${din(Number(d.amount ?? 0))} za sledeću kupovinu — EXIT Denim`,
  displayName: "Kredit je spreman",
  previewData: PREVIEW,
} satisfies TemplateEntry;

export const reminderTemplate = {
  component: CreditReminder,
  subject: (d: Record<string, unknown>) =>
    `Tvojih ${din(Number(d.amount ?? 0))} ističe ${String(d.expiresOn ?? "uskoro")} — EXIT Denim`,
  displayName: "Kredit uskoro ističe",
  previewData: PREVIEW,
} satisfies TemplateEntry;
