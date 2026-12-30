import { createFileRoute } from "@tanstack/react-router";
import { Layout } from "@/components/Layout";
import { openCookieSettings } from "@/components/CookieBanner";

export const Route = createFileRoute("/privatnost")({
  head: () => ({
    meta: [
      { title: "Privatnost i kolačići — EXIT Denim" },
      { name: "description", content: "Kako EXIT Denim koristi podatke i Google Ads kolačiće za merenje porudžbina." },
      { property: "og:title", content: "Privatnost i kolačići — EXIT Denim" },
      { property: "og:description", content: "Kako EXIT Denim koristi podatke i Google Ads kolačiće za merenje porudžbina." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <Layout>
    <section className="mx-auto max-w-2xl px-5 py-16 text-foreground">
      <h1 className="text-3xl font-semibold">Privatnost i kolačići</h1>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-muted-foreground">
        <p>Podatke iz porudžbine (ime, telefon, e-mail, adresa) koristimo samo za isporuku i kontakt u vezi sa porudžbinom.</p>
        <p>Mere koje unesete u savetnik za broj (visina, težina, građa, obim struka, broj koji nosite, mere vaših farmerki) i EXIT par za koji kažete da vam savršeno stoji čuvaju se samo na vašem uređaju. Našem serveru se šalju samo da izračuna broj i tamo se ne čuvaju. Brišete ih dugmetom „Obriši moje mere“ u savetniku ili brisanjem podataka ovog sajta u pregledaču.</p>
        <p>Uz porudžbinu čuvamo koji broj vam je preporučen, na osnovu čega (na primer po visini i težini) i koji ste kupili, a ako par zamenite, zbog čega i za koji broj. Mere tela i mere vaših farmerki ne čuvamo uz porudžbinu.</p>
        <p>Posle isporuke možete da nam kažete kako vam farmerke stoje. To nije obavezno. Odgovor čuvamo samo uz vašu saglasnost, možete da ga promenite ili povučete, a koristimo ga da proverimo koliko je preporuka broja tačna i da je popravimo.</p>
        <p>Podatke iz upita za veleprodaju (naziv butika, grad, telefon) koristimo samo da vam odgovorimo na upit.</p>
        <p>Sajt koristi Google Ads oznaku (Google LLC) da izmeri kada neko posle klika na naš oglas završi porudžbinu (broj porudžbine i iznos) i da Google bolje prikazuje oglase. Google pri tome koristi kolačiće i podatke o uređaju. Posetiocima iz zemalja koje to zahtevaju oznaka se učitava tek posle pristanka.</p>
        <p>Kako Google koristi podatke: <a className="underline" href="https://business.safety.google/privacy/" target="_blank" rel="noreferrer">business.safety.google/privacy</a>.</p>
        <p>Pristanak možete povući ili promeniti bilo kada:</p>
        <button className="btn-outline" onClick={openCookieSettings}>Podešavanja kolačića</button>
      </div>
    </section>
    </Layout>
  );
}
