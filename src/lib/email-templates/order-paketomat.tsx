import * as React from "react";
import { PAKETOMAT } from "@/lib/paketomat";
import type { TemplateEntry } from "./registry";
import { din, firstName, type EmailItem } from "./format";
import { PREVIEW_ORDER } from "./preview-data";
import {
  Footer,
  Header,
  HelpCard,
  Hero,
  Info,
  Items,
  Notice,
  OrderNo,
  Shell,
  Steps,
  Totals,
} from "./ui";

// Podsetnik kupcu kad vlasnik u administraciji označi da porudžbina ide na Poštin paketomat.
// Jedan cilj: da kupac paket preuzme na vreme i da se ne vrati. Bez preporuka i reklame.

interface Props {
  name?: string;
  orderNumber?: string;
  phone?: string;
  /** Koji paketomat, kako ga je vlasnik upisao (npr. „NIS Petrol, Novi Pazar, Ul. …“). */
  pickupPoint?: string | null;
  items?: EmailItem[];
  subtotal?: number;
  shipping?: number;
  discount?: number;
  promoCode?: string | null;
  /** Iskorišćen store kredit. */
  creditUsed?: number;
  total?: number;
}

const H = PAKETOMAT.hours;

function OrderPaketomat(props: Props) {
  const { name, orderNumber, phone, pickupPoint, items = [], total } = props;
  const first = firstName(name);
  const pay = total != null && total > 0;
  const campaign = "paketomat";

  const steps = [
    {
      title: "Sačekaj poruku Pošte Srbije",
      text: `Stiže preko Vibera ili SMS-a${phone ? ` na broj ${phone}` : ""}. U njoj je kod za preuzimanje, zato je ne briši.`,
    },
    ...(pay
      ? [
          {
            title: "Plati na kasi pumpe",
            text: `Pokaži kasiru kod iz poruke i plati ${din(total)}, gotovinom ili karticom.`,
          },
        ]
      : []),
    {
      title: "Otvori paketomat",
      text: "Na ekranu paketomata unesi kod iz poruke i prati uputstvo. Paketomat na pumpi radi u radno vreme pumpe.",
    },
  ];

  return (
    <Shell
      preview={`Kad stigne poruka Pošte, paket te čeka ${H} sati.${pay ? ` Na kasi pumpe plaćaš ${din(total)}.` : ""}`}
    >
      <Header campaign={campaign} />
      <Hero
        title="Tvoj paket ide u paketomat"
        lead={`${first ? `${first}, paket` : "Paket"} smo poslali na Poštin paketomat. Kad stigne, Pošta Srbije ti šalje poruku sa kodom za preuzimanje.`}
        meta={<OrderNo value={orderNumber} />}
      />
      <Notice
        title={`Preuzmi ga u roku od ${H} sati`}
        text="Rok počinje kad paket stigne u paketomat, odnosno kad ti stigne poruka Pošte."
      />
      {pickupPoint ? <Info title="Paketomat" lines={[pickupPoint]} /> : null}
      <Steps title="Kako da preuzmeš paket" steps={steps} />
      <Info
        title="Ako ne stigneš na vreme"
        lines={[
          `Paket prelazi u poštu kojoj paketomat pripada i tamo čeka do isteka roka čuvanja od ${PAKETOMAT.postOfficeDays} radnih dana. Posle toga se vraća nama.`,
          "Javi nam se čim vidiš da ne stižeš, pa ćemo zajedno naći rešenje.",
        ]}
      />
      <Items items={items} />
      {pay ? (
        <Totals
          subtotal={props.subtotal}
          discount={props.discount}
          promoCode={props.promoCode}
          credit={props.creditUsed}
          shipping={props.shipping}
          total={total}
          totalLabel="Za plaćanje"
          note="Plaćaš na kasi benzinske pumpe, gotovinom ili karticom."
        />
      ) : null}
      <HelpCard
        title="Nije stigla poruka ili ne stižeš?"
        text="Javi nam se i proverićemo pošiljku sa Poštom."
        orderNumber={orderNumber}
      />
      <Footer campaign={campaign} />
    </Shell>
  );
}

export const template = {
  component: OrderPaketomat,
  subject: (d: Record<string, any>) =>
    `Porudžbina #${d.orderNumber ?? ""} ide u paketomat: preuzmi je u roku od ${H} sati — EXIT Denim`,
  displayName: "Podsetnik za paketomat",
  previewData: {
    ...PREVIEW_ORDER,
    pickupPoint: "Paketomat na NIS Petrol pumpi, Novi Pazar",
  },
} satisfies TemplateEntry;
