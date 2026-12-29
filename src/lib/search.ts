// Pretraga kataloga onako kako kupci kucaju: kroj, boja, kategorija, broj ili šifra,
// bez obzira na kvačice (crne/crna, dzeparke/džeparke) i padeže. Sve reči moraju da se
// poklope (npr. „crne slim 34“). Broj od 28 do 46 znači veličinu koja je na stanju.

type Searchable = {
  name?: string | null;
  sku?: string | null;
  fabric?: string | null;
  color?: string | null;
  fit?: string | null;
  category?: string | null;
  stock?: Record<string, number> | null;
};

const LETTERS: Record<string, string> = { š: "s", č: "c", ć: "c", ž: "z", đ: "dj" };

/** Mala slova, bez kvačica: „Džeparke Čvrste“ → „dzeparke cvrste“. */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/[ščćžđ]/g, (c) => LETTERS[c] ?? c)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

// Reči koje kupci koriste za kategorije i krojeve.
const CATEGORY_WORDS: Record<string, string> = {
  jeans: "farmerke farmerice dzins teksas jeans denim",
  chino: "chino cino pantalone",
  cargo: "cargo kargo dzeparke dzepovi pantalone",
};
const FIT_WORDS: Record<string, string> = {
  Slim: "slim uske",
  "Regular Slim": "regular slim",
  Relaxed: "relaxed regular ravna nogavica komotne siroke",
  Bootcut: "bootcut siroke",
  Flare: "flare zvoncare siroke",
  Cropped: "cropped kratke skracene",
  Cargo: "cargo",
};

/** Reč bez poslednjeg samoglasnika, da se poklope oblici: crne/crna, plave/plava. */
function stem(word: string): string {
  return word.length >= 4 && /[aeiou]$/.test(word) ? word.slice(0, -1) : word;
}

export function queryWords(query: string): string[] {
  return fold(query)
    .split(/[\s,.;/+]+/)
    .map((w) => w.trim())
    .filter(Boolean);
}

export function matchesQuery(product: Searchable, query: string): boolean {
  const words = queryWords(query);
  if (!words.length) return true;
  const haystack = fold(
    [
      product.name,
      product.sku,
      product.fabric,
      product.color,
      product.fit,
      CATEGORY_WORDS[String(product.category ?? "")] ?? product.category,
      FIT_WORDS[String(product.fit ?? "")],
    ]
      .filter(Boolean)
      .join(" "),
  );
  return words.every((word) => {
    if (/^\d{2}$/.test(word) && Number(word) >= 28 && Number(word) <= 46) {
      return (product.stock?.[word] ?? 0) > 0;
    }
    return haystack.includes(stem(word));
  });
}

/** Brze pretrage u prozoru za pretragu (krojevi i boje koje su u ponudi). */
export const QUICK_SEARCHES = [
  "Regular",
  "Regular Slim",
  "Crne",
  "Bootcut",
  "Cropped",
  "Tamno plave",
] as const;
