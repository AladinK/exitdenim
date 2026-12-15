import { Link } from "@tanstack/react-router";
import { ecommerce } from "@/lib/analytics";
import { BRAND } from "@/lib/brand";
// Fotografija je kadar iz našeg snimka laserske obrade (isti snimak je niže na početnoj, u delu o
// proizvodnji): farmerke na mašini, pola obrađene, pola još sirov indigo. Prava fotografija iz
// proizvodnje, bez lica i bez AI slika; natpis proizvođača mašine na zidu je retuširan.
import photo from "@/assets/exit-farmerke-laserska-obrada.webp.asset.json";
import photo720 from "@/assets/exit-farmerke-laserska-obrada-720.webp.asset.json";
import photo480 from "@/assets/exit-farmerke-laserska-obrada-480.webp.asset.json";

/** Naslovna fotografija: za sliku u naslovu, preload i strukturirane podatke početne. */
export const HERO_PHOTO = {
  url: photo.url,
  width: 1080,
  height: 1919,
  alt: "Farmerke na laseru za obradu denima u proizvodnji EXIT",
  srcSet: `${photo480.url} 480w, ${photo720.url} 720w, ${photo.url} 1080w`,
  // Širina prozora na računaru: ostatak pored crnog polja, najmanje 40% ekrana (isti račun kao u styles.css).
  // Na telefonu prozor seče fotografiju po širini (object-fit: cover), pa je tražena širina veća od prozora.
  sizes: "(min-width: 900px) max(40vw, calc(100vw - 139vh + 322px)), 54vw",
} as const;

/** Slova naslova (League Gothic, samo znakovi koji nam trebaju): učitava se unapred na početnoj. */
export const HERO_FONT = "/media/league-gothic-exit.woff2";

/** `from` je najniža cena iz kataloga; bez kataloga cenu ne prikazujemo. */
export function Hero({ from }: { from: number | null }) {
  return (
    <section className="exit-hero" aria-label="EXIT muške farmerke">
      <h1 className="exit-hero-type">
        {/* Tri reda su zadata: svaki red je jedna celina i svi su iste širine. */}
        <span className="exit-hero-hook">
          <span>Dosta si se ti</span> <span>prilagođavao</span> <span>pantalonama.</span>
        </span>{" "}
        <span className="exit-hero-turn">Sad je red na njih.</span>
      </h1>
      <div className="exit-hero-photo">
        <img
          src={HERO_PHOTO.url}
          srcSet={HERO_PHOTO.srcSet}
          sizes={HERO_PHOTO.sizes}
          width={HERO_PHOTO.width}
          height={HERO_PHOTO.height}
          alt={HERO_PHOTO.alt}
          fetchPriority="high"
        />
      </div>
      <div className="exit-hero-offer">
        <p className="exit-hero-sub">
          <span>Pronađi kroj koji ti odgovara.</span>{" "}
          <span>Domaća proizvodnja od {BRAND.foundedYear}.</span>
        </p>
        {from ? (
          <p className="exit-hero-price">Od {Math.round(from).toLocaleString("sr-RS")} RSD</p>
        ) : null}
        <Link
          to="/vodic-za-farmerke"
          className="exit-hero-cta"
          onClick={() => ecommerce.cta("find_fit", "hero")}
        >
          Pronađi svoj kroj <span aria-hidden="true">→</span>
        </Link>
        <p className="exit-hero-terms">
          <span>Besplatna dostava</span>
          <i aria-hidden="true"> · </i>
          <span>Plaćanje pouzećem</span>
        </p>
      </div>
    </section>
  );
}
