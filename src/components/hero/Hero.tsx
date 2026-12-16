import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ecommerce } from "@/lib/analytics";
import { BRAND } from "@/lib/brand";
import still from "@/assets/exit-farmerke-laserska-obrada.webp.asset.json";
import { captionState, startFilm, type Clip } from "./film";
import { HeroFinder } from "./HeroFinder";

// Naslovna „do jaja“ (vlasnik, 15. i 16. 12. 2026): film koji se pomera skrolom, natpisi na
// trakama kao u našim reklamama (Montserrat 900; bela i crna, zelena samo za odgovor) i birač broja
// na kraju. Sve što se vidi je pravo: naš snimak laserske obrade, kadar po kadar
// (public/media/film: „m“ je ceo uspravni kadar za telefone, „d“ položeni isečak koji prati laser,
// za računare), pa prava fotografija dugmeta sa našim znakom. Vlasnik: samo pravi snimci i prave
// fotografije; nijedna AI slika i nijedan kodirani 3D prikaz.
const FRAMES = 121;
const frame = (set: "m" | "d", index: number) =>
  `/media/film/${set}/${String(index).padStart(3, "0")}.webp`;
const BUTTON = { m: "/media/exit-dugme-kroj-m.webp", d: "/media/exit-dugme-kroj-d.webp" } as const;

/** Prvi kadar filma: vidi se odmah, pre nego što film krene, i ostaje kad film ne radi. */
export const HERO_POSTER = {
  phone: { url: frame("m", 0), media: "(orientation: portrait)", width: 540, height: 960 },
  wide: { url: frame("d", 0), media: "(orientation: landscape)", width: 1280, height: 720 },
  alt: "Farmerke na laseru za obradu denima u proizvodnji EXIT",
} as const;

/** Fotografija početne za pretraživače i strukturirane podatke (kadar iz istog snimka). */
export const HERO_PHOTO = {
  url: still.url,
  width: 1080,
  height: 1919,
  alt: HERO_POSTER.alt,
} as const;

/** Slova natpisa (Montserrat 900, samo znakovi koji nam trebaju): učitavaju se unapred. */
export const HERO_FONT = "/media/montserrat-900-exit.woff2";

// Raspored filma po napretku skrola (0–1): naslov, laser sa tri natpisa, pretapanje u
// fotografiju dugmeta, pa birač broja.
const HOOK_UNTIL = 0.1;
const LASER = [0, 0.74] as const;
const BUTTON_FROM = 0.8;
const END_FROM = 0.81;

const clips = (set: "m" | "d"): Clip[] => [
  { count: FRAMES, url: (index) => frame(set, index), from: LASER[0], to: LASER[1] },
  { count: 1, url: () => BUTTON[set], from: BUTTON_FROM, to: 1, zoom: [1.08, 1] },
];

/**
 * Natpisi preko filma. Svaka tvrdnja je sa sajta: grad i godina iz `BRAND`, laser iz dela o
 * proizvodnji, a „Nije do tebe. Do kroja je.“ je vlasnikova rečenica o brendu.
 */
const CAPTIONS: { from: number; to: number; side: "bl" | "tr" | "tl"; lines: string[] }[] = [
  {
    from: 0.14,
    to: 0.3,
    side: "bl",
    lines: ["Šijemo ih sami.", `${BRAND.city}, od ${BRAND.foundedYear}.`],
  },
  { from: 0.34, to: 0.5, side: "tr", lines: ["Pranje crta laser.", "Liniju po liniju."] },
  { from: 0.54, to: 0.7, side: "tl", lines: ["Nije do tebe.", "Do kroja je."] },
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
  // prati skrol, bez dokližavanja, a trake ne „udaraju“.
  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const land = window.matchMedia(HERO_POSTER.wide.media);
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } })
      .connection;
    const sync = () => {
      setWide(land.matches);
      setCalm(calm.matches);
      setFilm(connection?.saveData ? "off" : "on");
    };
    sync();
    calm.addEventListener("change", sync);
    land.addEventListener("change", sync);
    return () => {
      calm.removeEventListener("change", sync);
      land.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    const root = track.current;
    const scene = stage.current;
    const screen = canvas.current;
    if (film !== "on" || !root || !scene || !screen) return;
    const caps = [...scene.querySelectorAll<HTMLElement>("[data-from]")];
    const count = scene.querySelector<HTMLElement>("[data-count]");
    let shown = -1;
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
          cap.style.transform = `translate3d(0, ${state.shift.toFixed(1)}px, 0)`;
          cap.style.visibility = state.opacity > 0.01 ? "visible" : "hidden";
        }
        const percent = Math.round(Math.min(1, p / LASER[1]) * 100);
        if (count && percent !== shown) {
          shown = percent;
          count.textContent = String(percent).padStart(2, "0");
        }
      },
    });
  }, [film, wide, calm]);

  const skip = () => {
    const root = track.current;
    if (!root) return;
    const top = root.getBoundingClientRect().bottom + window.scrollY - 60;
    window.scrollTo({ top, behavior: "smooth" });
  };

  const cta = (where: string) => (
    <Link to="/moj-kroj" className="exit-film-cta" onClick={() => ecommerce.cta("find_fit", where)}>
      Pronađi svoj kroj <span aria-hidden="true">→</span>
    </Link>
  );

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
          <h1 className="exit-strips">
            <span className="exit-strip">Dosta si se ti</span>{" "}
            <span className="exit-strip">prilagođavao</span>{" "}
            <span className="exit-strip">pantalonama.</span>{" "}
            <span className="exit-strip" data-tone="k" data-size="s">
              Sad je red na njih.
            </span>
          </h1>
          <div className="exit-film-offer">
            <div className="exit-film-buy">
              {cta("hero")}
              {from ? (
                <p className="exit-film-price">Od {Math.round(from).toLocaleString("sr-RS")} RSD</p>
              ) : null}
            </div>
            <p className="exit-film-terms">Besplatna dostava · Plaćanje pouzećem</p>
          </div>
        </div>

        {CAPTIONS.map((caption) => (
          <p
            key={caption.from}
            className="exit-film-cap exit-strips"
            data-side={caption.side}
            data-from={caption.from}
            data-to={caption.to}
          >
            {caption.lines.map((line) => (
              <span key={line} className="exit-strip">
                {line}
              </span>
            ))}
          </p>
        ))}

        <HeroFinder from={END_FROM} to={2} />

        <div className="exit-film-go" data-from={HOOK_UNTIL + 0.02} data-to={BUTTON_FROM - 0.03}>
          {cta("hero_film")}
        </div>

        <div className="exit-film-rail" aria-hidden="true">
          <span>Sirov</span>
          <i />
          <span>Gotov</span>
          <b data-count>00</b>
        </div>
        <p className="exit-film-hint" aria-hidden="true">
          Skroluj
        </p>
        <button type="button" className="exit-film-skip" onClick={skip}>
          Preskoči film
        </button>
      </div>
    </section>
  );
}
