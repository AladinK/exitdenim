// Vodič za farmerke: svako pitanje ima svoju stranicu /vodic-za-farmerke/<slug> (vlasnik, 23. 12. 2026).
// Tekst je u src/content/vodic/<slug>.json, spisak u src/content/vodic-index.json (scripts/vodic-index.mjs).
import index from "@/content/vodic-index.json";
import { BRAND, PRICE_LIST_TEXT, SIZE_EXCHANGE_TEXT } from "@/lib/brand";
import { bundleSentence } from "@/lib/bundle-pricing";
import type { FitShape } from "@/components/vodic/FitFigure";

export type GuideVisualData =
  | { kind: "fits"; show: FitShape[]; focus: FitShape; note?: string }
  | {
      kind: "scale";
      unit: string;
      min: number;
      max: number;
      range: [number, number];
      marks: { v: number; label: string }[];
      note?: string;
    }
  | { kind: "steps"; items: { t: string; d: string }[]; note?: string }
  | { kind: "sizes"; focus: string[]; note?: string }
  | {
      kind: "versus";
      left: { t: string; items: string[] };
      right: { t: string; items: string[] };
      note?: string;
    }
  | { kind: "signs"; good: string[]; bad: string[]; note?: string }
  | { kind: "combo"; items: { k: string; v: string; w: string }[]; note?: string }
  | { kind: "facts"; items: { big: string; small: string }[]; note?: string };

export type GuideBlock = {
  h: string;
  p?: string[];
  list?: string[];
  table?: { head: string[]; rows: string[][] };
};

export type GuideArticle = {
  slug: string;
  section: string;
  q: string;
  title: string;
  description: string;
  answer: string;
  key: string[];
  visual: GuideVisualData;
  blocks: GuideBlock[];
  faq: { q: string; a: string }[];
  related: string[];
  links: { to: string; label: string }[];
  models: string | null;
  photo: string | null;
  sources: { name: string; url: string }[];
};

export type GuideItem = { slug: string; q: string; a: string };
export type GuideSection = { id: string; title: string; lead: string; items: GuideItem[] };

/** Datum objave i poslednje provere svih tekstova u vodiču. */
export const GUIDE_PUBLISHED = "2026-12-23";
export const GUIDE_UPDATED = "2026-12-24";
export const GUIDE_UPDATED_LABEL = "24. 12. 2026.";

export const GUIDE_PATH = "/vodic-za-farmerke";
export const guidePath = (slug: string) => `${GUIDE_PATH}/${slug}`;

/** Pitanja spojena sa srodnim 24. 12. 2026: stara adresa vodi (301) na stranicu koja sada ima odgovor. */
export const GUIDE_MERGED: Record<string, string> = {
  "kako-da-iskoristim-kod-za-popust": "da-li-imate-popust",
  "gde-je-kalkulator-velicine": "kako-da-odaberem-pravu-velicinu",
  "sta-je-flare-kroj": "koja-je-razlika-izmedju-bootcut-i-flare",
  "sta-je-skinny-kroj": "koja-je-razlika-izmedju-slim-i-skinny",
  "kako-prati-tamnoplave-farmerke": "kako-prati-crne-farmerke",
  "da-li-dostavljate-u-celu-srbiju": "koliko-kosta-dostava",
  "da-li-cu-dobiti-potvrdu-porudzbine": "kako-da-porucim",
  "da-li-moram-da-napravim-nalog": "kako-da-porucim",
};

/** Cene i uslovi stoje na jednom mestu (brand.ts), a u tekstovima samo oznake. */
export const fillFacts = (text: string) =>
  text
    .replaceAll("{{CENE}}", PRICE_LIST_TEXT)
    .replaceAll("{{ZAMENA}}", SIZE_EXCHANGE_TEXT)
    .replaceAll("{{PAKETI}}", bundleSentence());

const deepFill = <T>(value: T): T => {
  if (typeof value === "string") return fillFacts(value) as T;
  if (Array.isArray(value)) return value.map(deepFill) as T;
  if (value && typeof value === "object")
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, deepFill(v)])) as T;
  return value;
};

export const GUIDE: GuideSection[] = deepFill(index as GuideSection[]);
export const GUIDE_ITEMS = GUIDE.flatMap((s) => s.items.map((i) => ({ ...i, section: s.id })));
export const GUIDE_COUNT = GUIDE_ITEMS.length;
export const guideItem = (slug: string) => GUIDE_ITEMS.find((i) => i.slug === slug);

const files = import.meta.glob<{ default: GuideArticle }>("../content/vodic/*.json");

/** Učitava samo traženi tekst; ostali ne ulaze u stranicu. */
export async function loadGuideArticle(slug: string): Promise<GuideArticle | undefined> {
  const load = files[`../content/vodic/${slug}.json`];
  return load ? deepFill((await load()).default) : undefined;
}

export const guideImage = (slug: string) => `${BRAND.url}/media/vodic/${slug}.jpg`;

/** Tekst bez oznaka za linkove, za schema.org i llms-full.txt. */
export const plainText = (text: string) => text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

type Photo = { src: string; width: number; height: number; alt: string; caption?: string };
const R = "/media/radnje";
/** Prave fotografije: EXIT snimanja i sopstvene objave EXIT radnji. */
export const GUIDE_PHOTOS: Record<string, Photo> = {
  "model-ravne": {
    src: "/media/exit-straight-denim.webp",
    width: 700,
    height: 1053,
    alt: "Muškarac u beloj majici i plavim farmerkama ravnog kroja",
  },
  "model-sedi": {
    src: "/media/exit-seated-cover.webp",
    width: 1400,
    height: 933,
    alt: "Muškarac u farmerkama sedi na podu studija",
  },
  "model-kosulja": {
    src: "/media/exit-muske-farmerke-kolekcija.webp",
    width: 1400,
    height: 933,
    alt: "Muškarac u teksas košulji i tamnim farmerkama",
  },
  "model-ulica": {
    src: "/media/exit-city-denim.webp",
    width: 800,
    height: 690,
    alt: "Muškarac u teksas košulji i farmerkama na ulici",
  },
  "model-cargo": {
    src: "/media/exit-studio-cargo.webp",
    width: 900,
    height: 945,
    alt: "Muškarac skače u maslinastim cargo pantalonama",
  },
  // Fotografije koje je vlasnik poslao za vodič 23. 12. 2026. (samo muške).
  kontejneri: {
    src: "/media/vodic/exit-teksas-kontejneri.webp",
    width: 1400,
    height: 933,
    alt: "Muškarac u teksas košulji i farmerkama naslonjen na kontejner",
  },
  "crne-majica": {
    src: "/media/vodic/exit-crne-farmerke-bela-majica.webp",
    width: 730,
    height: 783,
    alt: "Crne farmerke uz belu majicu i visoke crne patike",
  },
  "teksas-teksas": {
    src: "/media/vodic/exit-teksas-na-teksas.webp",
    width: 700,
    height: 933,
    alt: "Muškarac u teksas košulji i tamnijim farmerkama",
  },
  "teksas-kosulja": {
    src: "/media/vodic/exit-teksas-kosulja-ulica.webp",
    width: 1060,
    height: 1000,
    alt: "Teksas košulja preko bele majice, uz farmerke",
  },
  "teksas-portret": {
    src: "/media/vodic/exit-teksas-kosulja-portret.webp",
    width: 830,
    height: 913,
    alt: "Muškarac u teksas košulji zavrnutih rukava i farmerkama",
  },
  "teksas-hod": {
    src: "/media/vodic/exit-teksas-kosulja-hod.webp",
    width: 950,
    height: 960,
    alt: "Muškarac u teksas košulji i beloj majici na ulici",
  },
  laser: {
    src: "/media/exit-farmerke-laserska-obrada.webp",
    width: 1080,
    height: 1919,
    alt: "Laser obrađuje nogavicu farmerki",
    caption: "Laserska obrada teksasa, Jeanologia.",
  },
  polica: {
    src: `${R}/loznica/exit-loznica-2.webp`,
    width: 720,
    height: 1280,
    alt: "Zid sa farmerkama u radnji EXIT Loznica",
    caption: "Farmerke u radnji EXIT Loznica.",
  },
  "police-pantalone": {
    src: `${R}/loznica/exit-loznica-4.webp`,
    width: 720,
    height: 1280,
    alt: "Složene farmerke i pantalone na policama u radnji EXIT Loznica",
    caption: "Police u radnji EXIT Loznica.",
  },
  "majice-farmerke": {
    src: `${R}/bijeljina/exit-bijeljina-2.webp`,
    width: 1000,
    height: 1333,
    alt: "Složene farmerke i majice u radnji EXIT Bijeljina",
    caption: "Radnja EXIT Bijeljina.",
  },
  kombinacija: {
    src: `${R}/zvornik/exit-zvornik-5.webp`,
    width: 1000,
    height: 1247,
    alt: "Farmerke, prsluk i patike složeni u kombinaciju",
    caption: "Kombinacija iz radnje EXIT Zvornik.",
  },
  "chino-kombinacija": {
    src: `${R}/zvornik/exit-zvornik-7.webp`,
    width: 1000,
    height: 1333,
    alt: "Pantalone, kaiš, košulje i cipele složeni u kombinaciju",
    caption: "Kombinacija iz radnje EXIT Zvornik.",
  },
  "cipele-kais": {
    src: `${R}/leskovac-exit-shop/exit-shop-leskovac-5.webp`,
    width: 1000,
    height: 1249,
    alt: "Kožne cipele, novčanik i kaiš",
    caption: "EXIT Shop Leskovac.",
  },
  cipele: {
    src: `${R}/leskovac-exit-shop/exit-shop-leskovac-7.webp`,
    width: 1000,
    height: 1000,
    alt: "Braon kožne cipele na EXIT kutiji",
    caption: "EXIT Shop Leskovac.",
  },
  patike: {
    src: `${R}/doboj/butik-exit-doboj-6.webp`,
    width: 1000,
    height: 1333,
    alt: "Crne patike na postolju",
    caption: "Butik EXIT Doboj.",
  },
  "patike-sto": {
    src: `${R}/loznica/exit-loznica-6.webp`,
    width: 720,
    height: 1280,
    alt: "Muške patike na stolu u radnji EXIT Loznica",
    caption: "Radnja EXIT Loznica.",
  },
  sako: {
    src: `${R}/doboj/butik-exit-doboj-5.webp`,
    width: 720,
    height: 1280,
    alt: "Crni sako i sive pantalone na lutki",
    caption: "Butik EXIT Doboj.",
  },
  kosulja: {
    src: `${R}/sid/boutique-exit-sid-1.webp`,
    width: 1080,
    height: 1350,
    alt: "Plava EXIT košulja od lana i pamuka",
    caption: "Boutique EXIT Šid.",
  },
};
