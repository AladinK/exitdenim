import { createFileRoute } from "@tanstack/react-router";
import { Layout } from "@/components/Layout";
import { openCookieSettings } from "@/components/CookieBanner";
import { BRAND } from "@/lib/brand";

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
        <p>Podatke iz upita za veleprodaju (naziv butika, grad, telefon) koristimo samo da vam odgovorimo na upit.</p>
        <h2 className="pt-2 text-lg font-semibold text-foreground">Nalog kupca i popust od 20%</h2>
        <p>Kada napravite nalog, čuvamo vašu e-mail adresu i datum kada je nalog napravljen. Uz nalog čuvamo i porudžbine koje pošaljete dok ste prijavljeni.</p>
        <p>Nalog daje 20% popusta na jednu kupovinu u svakih 30 dana, računato od dana kada je nalog napravljen. Da bismo znali da li je popust iskorišćen, uz porudžbinu beležimo da je poslata sa tim popustom.</p>
        <h2 className="pt-2 text-lg font-semibold text-foreground">Mejl podsetnik</h2>
        <p>Ako je podsetnik uključen na vašem nalogu, šaljemo vam mejl kada popust od 20% ponovo važi, najviše jednom u 30 dana. Kvadratić za podsetnik je pri pravljenju naloga unapred označen i možete ga skinuti. Čuvamo vaš izbor, kada je napravljen i za koji period je podsetnik poslat.</p>
        <p>Odjavljujete se linkom na dnu svakog podsetnika ili porukom na <a className="underline" href={`mailto:${BRAND.email}`}>{BRAND.email}</a>. Nalog i popust ostaju i posle odjave.</p>
        <p>Mejlove šaljemo preko servisa Resend, koji za to dobija vašu e-mail adresu i sadržaj poruke.</p>
        <p>Ako želite da obrišemo nalog, pišite nam na <a className="underline" href={`mailto:${BRAND.email}`}>{BRAND.email}</a> sa adrese na koju je nalog napravljen.</p>
        <h2 className="pt-2 text-lg font-semibold text-foreground">Kolačići i merenje oglasa</h2>
        <p>Sajt koristi Google Ads oznaku (Google LLC) da izmeri kada neko posle klika na naš oglas završi porudžbinu (broj porudžbine i iznos) i da Google bolje prikazuje oglase. Google pri tome koristi kolačiće i podatke o uređaju. Posetiocima iz zemalja koje to zahtevaju oznaka se učitava tek posle pristanka.</p>
        <p>Kako Google koristi podatke: <a className="underline" href="https://business.safety.google/privacy/" target="_blank" rel="noreferrer">business.safety.google/privacy</a>.</p>
        <p>Pristanak možete povući ili promeniti bilo kada:</p>
        <button className="btn-outline" onClick={openCookieSettings}>Podešavanja kolačića</button>
      </div>
    </section>
    </Layout>
  );
}
