import wide from "@/assets/exit-muske-farmerke-kolekcija.webp.asset.json";
import phone from "@/assets/exit-muske-farmerke-kolekcija-telefon.webp.asset.json";
import { HeroFinder } from "./HeroFinder";

// Naslovna (vlasnik, 22. 12. 2026): bez 3D filma („toliko ga ukomplikuje“), jedna mirna celina:
// njegova prava fotografija iz kolekcije, naslov, birač broja i šta kupac dobija. Mora da je
// razume i čovek od 50 godina koji retko koristi telefon („moj otac može da poruči“): krupna
// slova, dugmad − i +, jedno dugme dalje, bez skrola sa efektima i bez skrivenog sadržaja.
const ALT = "Muškarac u EXIT teksas košulji i farmerkama, studio fotografija iz kolekcije";

/** Fotografija naslovne: na telefonu uspravni isečak, na većem ekranu ceo kadar. */
export const HERO_POSTER = {
  phone: { url: phone.url, media: "(max-width: 767px)", width: 580, height: 933 },
  wide: { url: wide.url, media: "(min-width: 768px)", width: 1400, height: 933 },
  alt: ALT,
} as const;

/** Ista fotografija za pretraživače i strukturirane podatke. */
export const HERO_PHOTO = { url: wide.url, width: 1400, height: 933, alt: ALT } as const;

/** `from` je najniža cena iz kataloga; bez kataloga cenu ne prikazujemo. */
export function Hero({ from, fits }: { from: number | null; fits: string[] }) {
  return (
    <section className="exit-hero" aria-labelledby="hero-title">
      <picture className="exit-hero-photo">
        <source
          media={HERO_POSTER.wide.media}
          srcSet={HERO_POSTER.wide.url}
          width={HERO_POSTER.wide.width}
          height={HERO_POSTER.wide.height}
        />
        <img
          src={HERO_POSTER.phone.url}
          width={HERO_POSTER.phone.width}
          height={HERO_POSTER.phone.height}
          alt={ALT}
          fetchPriority="high"
        />
      </picture>
      <div className="exit-hero-body">
        <h1 id="hero-title">
          Dosta si se ti prilagođavao pantalonama. <span>Sad je red na njih.</span>
        </h1>
        <p className="exit-hero-lead">Podesi visinu i težinu. Odmah vidiš koji broj ti treba.</p>
        <HeroFinder from={from} fits={fits} />
      </div>
    </section>
  );
}
