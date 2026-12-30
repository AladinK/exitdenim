import { fitName } from "@/lib/fit-names";
import type { Lang } from "./intl";

type P = {
  name: string;
  slug: string;
  sku?: string | null;
  fit?: string | null;
  color?: string | null;
  category?: string | null;
  fabric?: string | null;
  weight?: string | null;
};
type T = Record<Lang, string>;

/** Boja iz baze → pridev ispred vrste (nemački: ženski rod, jer su Jeans, Chino i Cargohose die). */
const COLORS: Record<string, T> = {
  "srednje plava": { en: "Mid-blue", de: "Mittelblaue" },
  "tamno plava": { en: "Dark blue", de: "Dunkelblaue" },
  "svetlo plava": { en: "Light blue", de: "Hellblaue" },
  "plava sa ispranim efektom": { en: "Washed blue", de: "Blaue" },
  crna: { en: "Black", de: "Schwarze" },
  siva: { en: "Grey", de: "Graue" },
  "tamno siva": { en: "Dark grey", de: "Dunkelgraue" },
  "bež": { en: "Beige", de: "Beige" },
  maslinasta: { en: "Olive", de: "Olivgrüne" },
  "peščana": { en: "Sand", de: "Sandfarbene" },
  beige: { en: "Beige", de: "Beige" },
  navy: { en: "Navy", de: "Dunkelblaue" },
  olive: { en: "Olive", de: "Olivgrüne" },
  black: { en: "Black", de: "Schwarze" },
  sand: { en: "Sand", de: "Sandfarbene" },
};

export type Kind = "jeans" | "chino" | "cargo";
export const intlKind = (p: P): Kind => {
  const c = String(p.category ?? "").toLowerCase();
  if (c === "cargo" || p.fit === "Cargo") return "cargo";
  return c === "chino" ? "chino" : "jeans";
};
export const KIND_LABEL: Record<Kind, T> = {
  jeans: { en: "jeans", de: "Jeans" },
  chino: { en: "chinos", de: "Chino" },
  cargo: { en: "cargo trousers", de: "Cargohose" },
};
/** U bazi se ravna nogavica vodi kao Relaxed. */
export const FIT_LABEL: Record<string, T> = {
  Slim: { en: "Slim", de: "Slim" },
  "Regular Slim": { en: "Regular Slim", de: "Regular Slim" },
  Relaxed: { en: "Regular, straight leg", de: "Regular, gerades Bein" },
  Bootcut: { en: "Bootcut", de: "Bootcut" },
  Flare: { en: "Flare", de: "Flare" },
  Cropped: { en: "Cropped", de: "Cropped" },
  Cargo: { en: "Cargo", de: "Cargo" },
};

/** Oznaka modela: E-1006, EX-201. Dva stara modela je nemaju u nazivu. */
export const modelCode = (p: P) =>
  /\bE[X]?-\d{3,4}\b/.exec(p.name)?.[0] ?? (p.sku ? p.sku.replace(/^EX-JE-/, "") : "");

export function intlColor(p: P, lang: Lang) {
  return COLORS[String(p.color ?? "").trim().toLowerCase()]?.[lang] ?? "";
}

export function intlName(p: P, lang: Lang) {
  const kind = intlKind(p);
  const fit = kind === "jeans" && p.fit ? fitName(p.fit) : "";
  const code = modelCode(p);
  const color = intlColor(p, lang);
  return lang === "en"
    ? [color, fit, KIND_LABEL[kind].en, code].filter(Boolean).join(" ")
    : [color, KIND_LABEL[kind].de, code].filter(Boolean).join(" ") + (fit ? `, ${fit}` : "");
}

export function intlFabric(p: P, lang: Lang) {
  const f = String(p.fabric ?? "");
  const cotton = /(\d+)\s*%\s*(?:pamuk|cotton)/i.exec(f)?.[1];
  const elastane = /(\d+)\s*%\s*(?:elastin|elastane)/i.exec(f)?.[1];
  const parts = [
    cotton && `${cotton}% ${lang === "en" ? "cotton" : "Baumwolle"}`,
    elastane && `${elastane}% ${lang === "en" ? "elastane" : "Elasthan"}`,
  ].filter(Boolean);
  const text = parts.join(", ");
  return lang === "de" ? text.replace(/%/g, " %") : text;
}
export const intlWeight = (p: P) => (/\d.*oz/.test(String(p.weight ?? "")) ? String(p.weight) : "");

/** Izgled baš tog modela, po srpskom opisu iz baze. Nov model bez reda ovde dobija samo opšti opis. */
export const LOOKS: Record<string, T> = {
  "E-1006": {
    en: "A clean mid blue with soft fading on the thighs and knees. No rips and nothing loud, so it goes with whatever you already own.",
    de: "Ein klares Mittelblau, an Oberschenkeln und Knien leicht aufgehellt. Ohne Risse und ohne auffällige Details, passt also zu fast allem im Schrank.",
  },
  "E-1008": {
    en: "Black washed down to a soft charcoal tone, with subtle fading on the thighs and knees. No rips, just a tidy black pair.",
    de: "Schwarz, auf einen weichen Kohleton gewaschen, mit dezenten Aufhellungen an Oberschenkeln und Knien. Keine Risse, einfach eine saubere schwarze Jeans.",
  },
  "E-1009": {
    en: "A heavier black wash that lands close to graphite grey, with clearer fading on the thighs and knees. No rips.",
    de: "Stärker gewaschenes Schwarz, fast graphitgrau, mit deutlicheren Aufhellungen an Oberschenkeln und Knien. Ohne Risse.",
  },
  "E-1011": {
    en: "Deep dark blue with light, natural shading along the thighs and knees. Dark tonal stitching and plain metal details keep it smart enough for the office.",
    de: "Tiefes Dunkelblau mit leichter, natürlicher Schattierung an Oberschenkeln und Knien. Dunkle Nähte Ton in Ton und schlichte Metalldetails, damit geht sie auch im Büro.",
  },
  "E-1012": {
    en: "Mid blue with an acid-wash effect that turns towards sky blue, and pronounced lighter areas. The relaxed vintage look of the range.",
    de: "Mittelblau mit Acid-Wash-Effekt, der ins Himmelblaue geht, und kräftig aufgehellten Stellen. Der lässige Vintage-Look im Sortiment.",
  },
  "E-1013": {
    en: "Deep indigo with restrained fading, copper rivets and contrasting orange stitching. The classic dark denim look.",
    de: "Tiefes Indigo mit zurückhaltenden Aufhellungen, Kupfernieten und orangefarbenen Kontrastnähten. Der klassische dunkle Denim.",
  },
  "E-1014": {
    en: "A classic mid-blue wash with strong fading on the thighs and knees and contrast stitching, for an easy vintage look.",
    de: "Klassische mittelblaue Waschung mit kräftigen Aufhellungen an Oberschenkeln und Knien und Kontrastnähten. Lässig und leicht vintage.",
  },
  "E-2014": {
    en: "Washed black with a bluish cast and lighter creases on the thighs and knees. No rips.",
    de: "Gewaschenes Schwarz mit bläulichem Schimmer und helleren Falten an Oberschenkeln und Knien. Ohne Risse.",
  },
  "E-2017": {
    en: "Dark blue with strong fading on the thighs and knees and a grey-blue tone in the lighter areas. Looks worn in from day one, without rips.",
    de: "Dunkelblau mit kräftigen Aufhellungen an Oberschenkeln und Knien, in den hellen Partien graublau. Wirkt vom ersten Tag an eingetragen, ohne Risse.",
  },
  "E-2018": {
    en: "Deep, even black. No fading, no rips: a plain single-colour pair for men who want jeans without extras.",
    de: "Tiefes, gleichmäßiges Schwarz. Keine Aufhellungen, keine Risse: eine schlichte, einfarbige Jeans ohne Extras.",
  },
  "E-2019": {
    en: "Grey denim with clear fading and washed-in creases for a casual, authentic look.",
    de: "Grauer Denim mit deutlichen Aufhellungen und eingewaschenen Falten, lässig und authentisch.",
  },
  "E-2020": {
    en: "Rich mid blue with light fading and fine wash creases on the thighs. No rips.",
    de: "Sattes Mittelblau mit leichten Aufhellungen und feinen Waschfalten an den Oberschenkeln. Ohne Risse.",
  },
  "E-2022": {
    en: "A light, heavily washed blue with strong fading on the thighs and knees. No rips. The summer pair.",
    de: "Helles, stark gewaschenes Blau mit kräftigen Aufhellungen an Oberschenkeln und Knien. Ohne Risse. Die Jeans für den Sommer.",
  },
  "E-2027": {
    en: "Black denim with a light wash, a graphite tone and subtle fading at the front. Classic five pockets and a metal button.",
    de: "Schwarzer Denim, leicht gewaschen, mit Graphitton und dezenten Aufhellungen vorn. Klassische fünf Taschen und Metallknopf.",
  },
  "E-2028": {
    en: "Charcoal grey with vertical fading on the thighs and a slightly warmer tone in the lighter areas. No rips.",
    de: "Anthrazit mit senkrechten Aufhellungen an den Oberschenkeln und einem etwas wärmeren Ton in den hellen Partien. Ohne Risse.",
  },
  "E-3014": {
    en: "Mid blue with strong fading and small distressed spots on the thigh and knee. If you prefer a clean pair, E-2020 is the same colour without them.",
    de: "Mittelblau mit kräftigen Aufhellungen und kleinen Destroyed-Stellen an Oberschenkel und Knie. Wer es sauber mag: E-2020 hat dieselbe Farbe ohne Risse.",
  },
  "E-3016": {
    en: "A rich, naturally washed dark blue with a few small distressed spots on the thigh, knee and shin. For a clean dark blue pair, see E-2017.",
    de: "Sattes, natürlich gewaschenes Dunkelblau mit einigen kleinen Destroyed-Stellen an Oberschenkel, Knie und Schienbein. Ohne Risse gibt es Dunkelblau als E-2017.",
  },
  "E-3017": {
    en: "Grey denim with strong fading and subtle worn details.",
    de: "Grauer Denim mit kräftigen Aufhellungen und dezenten Used-Details.",
  },
  "E-3018": {
    en: "A lighter mid blue with strong fading, fine wash creases and small distressed spots on the thigh and knee.",
    de: "Helleres Mittelblau mit kräftigen Aufhellungen, feinen Waschfalten und kleinen Destroyed-Stellen an Oberschenkel und Knie.",
  },
  "E-4002": {
    en: "Black denim with a light washed effect. A clean, classic outline.",
    de: "Schwarzer Denim mit leichtem Wascheffekt. Klare, klassische Linie.",
  },
  "E-4004": {
    en: "Deep, even dark blue. No rips and no obvious fading, so it works with a shirt as well as with trainers.",
    de: "Tiefes, gleichmäßiges Dunkelblau. Keine Risse, keine auffälligen Aufhellungen, passt also zum Hemd genauso wie zu Sneakern.",
  },
  "E-4005": {
    en: "Blue denim with subtle fading and contrast stitching. Quiet and tidy.",
    de: "Blauer Denim mit dezenten Aufhellungen und Kontrastnähten. Ruhig und ordentlich.",
  },
  "E-5003": {
    en: "Black washed to dark grey, with soft fading on the thighs and knees. No rips.",
    de: "Schwarz, auf Dunkelgrau gewaschen, mit weichen Aufhellungen an Oberschenkeln und Knien. Ohne Risse.",
  },
  "E-5008": {
    en: "Dark blue with natural fading and fine wash creases on the thighs and knees. No rips.",
    de: "Dunkelblau mit natürlichen Aufhellungen und feinen Waschfalten an Oberschenkeln und Knien. Ohne Risse.",
  },
  "E-5009": {
    en: "Mid blue with strong fading and wash creases, plus one small distressed spot high on the thigh. Without it, see E-5008.",
    de: "Mittelblau mit kräftigen Aufhellungen und Waschfalten, dazu eine kleine Destroyed-Stelle oben am Oberschenkel. Ohne Risse: E-5008.",
  },
  "E-5011": {
    en: "Blue denim with subtle fading and contrast stitching. The leg tapers slightly towards the hem.",
    de: "Blauer Denim mit dezenten Aufhellungen und Kontrastnähten. Das Bein läuft zum Saum leicht zu.",
  },
  "E-5012": {
    en: "Washed blue denim with subtle worn details and contrast stitching. The leg tapers slightly towards the hem.",
    de: "Gewaschener blauer Denim mit dezenten Used-Details und Kontrastnähten. Das Bein läuft zum Saum leicht zu.",
  },
  "1695": {
    en: "Dark blue denim with subtle fading and contrast stitching, for a classic, easy look over boots.",
    de: "Dunkelblauer Denim mit dezenten Aufhellungen und Kontrastnähten. Klassisch und lässig, auch über Stiefeln.",
  },
  "EX-201": {
    en: "Classic beige chinos in a soft fabric with a little stretch.",
    de: "Klassische beige Chino aus weichem Stoff mit etwas Stretch.",
  },
  "EX-202": {
    en: "Navy chinos, an easy step up from jeans.",
    de: "Dunkelblaue Chino, etwas schicker als Jeans und genauso unkompliziert.",
  },
  "EX-203": {
    en: "Olive cargo trousers with side pockets, made of pure cotton.",
    de: "Olivgrüne Cargohose mit Seitentaschen aus reiner Baumwolle.",
  },
  "EX-301": {
    en: "Black cargo trousers with practical side pockets, in a pure cotton twill.",
    de: "Schwarze Cargohose mit praktischen Seitentaschen, aus reinem Baumwolltwill.",
  },
  "EX-302": {
    en: "Sand-coloured cargo trousers with side pockets, in a pure cotton twill.",
    de: "Sandfarbene Cargohose mit Seitentaschen, aus reinem Baumwolltwill.",
  },
};

export const FIT_TEXT: Record<string, T> = {
  "Regular Slim": {
    en: "Room in the seat and thighs, then a gentle taper from the knee down. Tidy without squeezing.",
    de: "Platz an Gesäß und Oberschenkeln, ab dem Knie läuft das Bein leicht zu. Ordentlich, ohne einzuengen.",
  },
  Relaxed: {
    en: "Roomier and wider than Regular Slim, with a straight leg to the hem. It pulls less when you sit, drive or crouch.",
    de: "Lockerer und weiter als Regular Slim, mit geradem Bein bis zum Saum. Spannt weniger beim Sitzen, Autofahren und in der Hocke.",
  },
  Bootcut: {
    en: "Opens slightly from the knee to the hem, so it sits well over boots or chunky trainers.",
    de: "Wird ab dem Knie zum Saum etwas weiter und fällt gut über Stiefel oder kräftige Sneaker.",
  },
  Cropped: {
    en: "A shorter leg that reaches the ankle. Worth a look if jeans are usually too long for you or you like that length.",
    de: "Kürzeres Bein, das bis zum Knöchel reicht. Passt, wenn dir Jeans sonst zu lang sind oder du diese Länge magst.",
  },
  Slim: {
    en: "Follows the line of the leg and is narrower in the thigh. If you have strong thighs, choose Regular Slim or Regular instead.",
    de: "Folgt der Beinlinie und ist am Oberschenkel schmaler. Bei kräftigen Oberschenkeln nimm lieber Regular Slim oder Regular.",
  },
  Flare: {
    en: "Clearly wider from the knee down.",
    de: "Ab dem Knie deutlich weiter.",
  },
  Cargo: {
    en: "Side pockets and a casual cut. Good with a T-shirt or a hoodie.",
    de: "Seitentaschen und lässiger Schnitt. Gut zu T-Shirt oder Hoodie.",
  },
};

/** Udobni krojevi idu prvi (pravilo brenda: bez guranja uskih). */
export const FIT_ORDER = ["Regular Slim", "Relaxed", "Bootcut", "Cropped", "Cargo", "Slim", "Flare"];
export const byComfort = <X extends { fit?: string | null; name: string }>(a: X, b: X) => {
  const i = (x: X) => {
    const n = FIT_ORDER.indexOf(String(x.fit));
    return n < 0 ? FIT_ORDER.length : n;
  };
  return i(a) - i(b) || a.name.localeCompare(b.name);
};

export function intlDescription(p: P, lang: Lang): string[] {
  const look = LOOKS[modelCode(p)]?.[lang];
  const fit = p.fit ? FIT_TEXT[p.fit]?.[lang] : undefined;
  const stretch = /elast/i.test(String(p.fabric ?? ""));
  const made =
    lang === "en"
      ? `Made by EXIT Denim in Novi Pazar, Serbia.${stretch ? " A little elastane lets the fabric give when you sit or crouch." : ""}`
      : `Hergestellt von EXIT Denim in Novi Pazar, Serbien.${stretch ? " Etwas Elasthan sorgt dafür, dass der Stoff beim Sitzen und in der Hocke nachgibt." : ""}`;
  return [look, fit, made].filter((x): x is string => !!x);
}

export const availableSizes = (stock: Record<string, number> | null | undefined) =>
  Object.keys(stock ?? {})
    .sort((a, b) => Number(a) - Number(b) || a.localeCompare(b))
    .map((size) => ({ size, available: (stock ?? {})[size] > 0 }));
