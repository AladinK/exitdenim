import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ecommerce } from "@/lib/analytics";
import still from "@/assets/exit-farmerke-laserska-obrada.webp.asset.json";
import { captionState, startFilm, type Clip } from "./film";
import { HeroFinder } from "./HeroFinder";

// Naslovna (vlasnik, 15. i 16. 12. 2026): film koji se pomera skrolom, pa birač broja. Sve što se
// vidi je pravo: naš snimak laserske obrade, kadar po kadar (public/media/film: „m“ je ceo
// uspravni kadar za telefone, „d“ položeni isečak koji prati laser, za računare), pa prava
// fotografija modela koji sedi na podu (vlasnik, 16. 12.: pokazuje koliko su udobne, a dole je, pa
// ne smeta biraču gore). Nijedna AI slika i nijedan kodirani 3D prikaz.
// Izgled prati ostatak sajta (vlasnik, 16. 12.: „luxury“, manje teksta, brže do birača): slova
// sajta, rečenični oblik, dugme sajta; bez traka i velikih slova.
const FRAMES = 121;
const frame = (set: "m" | "d", index: number) =>
  `/media/film/${set}/${String(index).padStart(3, "0")}.webp`;
const SEATED = { m: "/media/exit-sedi-pod-m.webp", d: "/media/exit-sedi-pod-d.webp" } as const;
// Prvi kadar (22. 12. 2026, za veću prodaju): prava studijska fotografija modela u EXIT
// farmerkama, cela figura do patika, pa se pretapa u laser. Kupac prvo vidi kako farmerke stoje.
const STANDING = { m: "/media/exit-stoji-m.webp", d: "/media/exit-stoji-d.webp" } as const;

/** Prvi kadar filma: vidi se odmah, pre nego što film krene, i ostaje kad film ne radi. */
export const HERO_POSTER = {
  phone: { url: STANDING.m, media: "(orientation: portrait)", width: 540, height: 960 },
  wide: { url: STANDING.d, media: "(orientation: landscape)", width: 1280, height: 720 },
  alt: "Muškarac u plavim EXIT farmerkama i beloj majici, cela figura u studiju",
} as const;

/** Fotografija početne za pretraživače i strukturirane podatke (kadar iz istog snimka). */
export const HERO_PHOTO = {
  url: still.url,
  width: 1080,
  height: 1919,
  alt: HERO_POSTER.alt,
} as const;

// Raspored po napretku skrola (0–1): model u farmerkama sa naslovom, pretapanje u laser,
// pretapanje u fotografiju modela koji sedi, birač.
const HOOK_UNTIL = 0.1;
const OPENING = [0, 0.09] as const;
const LASER = [0.15, 0.6] as const;
const SEATED_FROM = 0.66;
const END_FROM = 0.7;

const clips = (set: "m" | "d"): Clip[] => [
  { count: 1, url: () => STANDING[set], from: OPENING[0], to: OPENING[1], zoom: [1, 1.03] },
  { count: FRAMES, url: (index) => frame(set, index), from: LASER[0], to: LASER[1] },
  { count: 1, url: () => SEATED[set], from: SEATED_FROM, to: 1, zoom: [1.04, 1] },
];

/** `from` je najniža cena iz kataloga; bez kataloga cenu ne prikazujemo. */
export function Hero({ from }: { from: number | null }) {
  const track = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [film, setFilm] = useState<"off" | "on">("off");
  const [wide, setWide] = useState(false);
  const [calm, setCalm] = useState(false);

  // Film ide uz uključen JS i bez štednje podataka. Pomera se samo dok kupac skroluje, pa ide i uz
  // „manje pokreta“ (Windows sa isključenim animacijama to javlja i vlasniku): tada kadar tačno
  // prati skrol, bez dokližavanja.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const land = window.matchMedia(HERO_POSTER.wide.media);
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } })
      .connection;
    const sync = () => {
      setWide(land.matches);
      setCalm(reduce.matches);
      setFilm(connection?.saveData ? "off" : "on");
    };
    sync();
    reduce.addEventListener("change", sync);
    land.addEventListener("change", sync);
    return () => {
      reduce.removeEventListener("change", sync);
      land.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    const root = track.current;
    const scene = stage.current;
    const screen = canvas.current;
    if (film !== "on" || !root || !scene || !screen) return;
    const caps = [...scene.querySelectorAll<HTMLElement>("[data-from]")];
    return startFilm({
      track: root,
      stage: scene,
      canvas: screen,
      clips: clips(wide ? "d" : "m"),
      smooth: !calm,
      onProgress: (p) => {
        scene.style.setProperty("--p", p.toFixed(4));
        for (const cap of caps) {
          const state = captionState(p, Number(cap.dataset.from), Number(cap.dataset.to));
          cap.style.opacity = state.opacity.toFixed(3);
          cap.style.transform = `translate3d(0, ${(state.shift * 0.6).toFixed(1)}px, 0)`;
          cap.style.visibility = state.opacity > 0.01 ? "visible" : "hidden";
        }
      },
    });
  }, [film, wide, calm]);

  const skip = () => {
    const root = track.current;
    if (!root) return;
    const top = root.getBoundingClientRect().bottom + window.scrollY - 60;
    window.scrollTo({ top, behavior: calm ? "auto" : "smooth" });
  };

  return (
    <section ref={track} className="exit-film" data-film={film} aria-label="EXIT muške farmerke">
      <div ref={stage} className="exit-film-stage">
        <picture className="exit-film-poster">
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
            alt={HERO_POSTER.alt}
            fetchPriority="high"
          />
        </picture>
        <canvas ref={canvas} className="exit-film-canvas" aria-hidden="true" />
        <div className="exit-film-shade" aria-hidden="true" />
        <div className="exit-film-bar" aria-hidden="true" />

        <div className="exit-film-cap exit-film-first" data-from="-1" data-to={HOOK_UNTIL}>
          <h1>
            Dosta si se ti prilagođavao pantalonama. <span>Sad je red na njih.</span>
          </h1>
          <Button asChild size="lg" className="exit-film-cta">
            <Link to="/moj-kroj" onClick={() => ecommerce.cta("find_fit", "hero")}>
              Pronađi svoj kroj <ArrowRight />
            </Link>
          </Button>
          <p className="exit-film-terms">
            {from ? `Od ${Math.round(from).toLocaleString("sr-RS")} RSD · ` : ""}Besplatna dostava ·
            Plaćanje pouzećem
          </p>
        </div>

        <p className="exit-film-cap exit-film-caption" data-from={LASER[0] + 0.02} data-to={0.5}>
          Laserska obrada u našoj radionici u Novom Pazaru.
        </p>

        <HeroFinder from={END_FROM} to={2} />

        <div className="exit-film-go" data-from={HOOK_UNTIL + 0.02} data-to={SEATED_FROM - 0.03}>
          <Button asChild size="sm" className="exit-film-cta">
            <Link to="/moj-kroj" onClick={() => ecommerce.cta("find_fit", "hero_film")}>
              Pronađi svoj kroj <ArrowRight />
            </Link>
          </Button>
        </div>
        <button type="button" className="exit-film-skip" onClick={skip}>
          Preskoči
        </button>
      </div>
    </section>
  );
}
