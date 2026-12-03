// Homepage facts derived from the live catalog and the confirmed brand data, so prices, counts
// and answers never drift from what the shop actually sells. Pure functions: tested in home-content.test.ts.
import { BRAND, MANUFACTURING, SIZE_EXCHANGE } from "@/lib/brand";
import { BUNDLE } from "@/lib/discounts";
import { LANDING_PAGES } from "@/lib/landing-pages";
import { PLACE_COUNT } from "@/lib/prodajna-mesta";

type CatalogItem = {
  category?: string | null;
  fit?: string | null;
  retail?: number | string | null;
  stock?: Record<string, number> | null;
};

export const din = (value: number) => `${Math.round(value).toLocaleString("sr-RS")} din`;

const kindOf = (p: CatalogItem) => {
  const c = String(p.category ?? "").toLowerCase();
  if (c === "cargo" || p.fit === "Cargo") return "cargo";
  if (c === "chino") return "chino";
  return "jeans";
};

export function minPrice(products: CatalogItem[], kind?: "jeans" | "chino" | "cargo") {
  const prices = products
    .filter((p) => !kind || kindOf(p) === kind)
    .map((p) => Number(p.retail))
    .filter((n) => Number.isFinite(n) && n > 0);
  return prices.length ? Math.min(...prices) : null;
}

/** A model counts as sold out only when the catalog lists sizes and none is in stock. */
export const soldOut = (p: CatalogItem) => {
  const stock = Object.values(p.stock ?? {});
  return stock.length > 0 && !stock.some((n) => n > 0);
};

/** Fit pages worth linking from the homepage: only fits the shop sells right now. */
export function fitSummary(products: CatalogItem[]) {
  return LANDING_PAGES.filter((page) => page.path.endsWith("-farmerke"))
    .map((page) => {
      const fit = page.h1.replace(/ farmerke$/, "");
      const count = products.filter((p) => kindOf(p) === "jeans" && p.fit === fit).length;
      return { fit, to: page.path, label: page.label, count };
    })
    .filter((f) => f.count > 0);
}

export type HomeQuestion = { q: string; a: string; link?: { to: string; label: string } };

/** Homepage questions, in the formal voice the homepage uses. */
export function homeQuestions(products: CatalogItem[]): HomeQuestion[] {
  const jeans = minPrice(products, "jeans");
  const chino = minPrice(products, "chino");
  const cargo = minPrice(products, "cargo");
  const prices = [
    jeans && `farmerke od ${din(jeans)}`,
    chino && `chino pantalone od ${din(chino)}`,
    cargo && `džeparke (cargo) od ${din(cargo)}`,
  ].filter(Boolean);
  const monthly = MANUFACTURING.averageMonthlyJeans.toLocaleString("sr-RS");
  const questions: HomeQuestion[] = [
    {
      q: "Gde se proizvode EXIT farmerke?",
      a: `U našoj fabrici u Novom Pazaru, gde farmerke šijemo od ${BRAND.foundedYear}. godine. Firma ${BRAND.legalName} zapošljava ${MANUFACTURING.employees} radnika i mesečno napravi oko ${monthly} komada jeansa.`,
      link: { to: "/proizvodnja", label: "O brendu i proizvodnji" },
    },
  ];
  if (prices.length) {
    questions.push({
      q: "Koliko koštaju EXIT farmerke?",
      a: `Cene su: ${prices.join(", ")}. Tačna cena piše uz svaki model. Dostava po Srbiji je besplatna, a za ${BUNDLE.minQty} ili više komada dobijate ${BUNDLE.pct}% popusta na celu porudžbinu.`,
    });
  }
  questions.push(
    {
      q: "Kako da izaberem kroj muških farmerki?",
      a: "Slim je uzak celom dužinom i prati liniju noge. Regular Slim ima više mesta u butini i sužava se ka dnu. Relaxed je širok i opušten, Bootcut se blago širi od kolena, a Cropped ima skraćenu nogavicu.",
      link: { to: "/vodic-za-farmerke", label: "Vodič za kroj i veličinu" },
    },
    {
      q: "Koju veličinu da uzmem?",
      a: "Šijemo veličine 31, 32, 33, 34, 36, 38 i 40. Brojevi prate Levi's veličine: ako nosite Levi's, uzmite isti broj. Na strani svakog modela kalkulator preporučuje broj po visini i težini.",
      link: { to: "/exit-ili-levis", label: "Levi's broj i kroj u EXIT-u" },
    },
    {
      q: "Kako se plaća i kada stiže paket?",
      a: `Plaćate pouzećem, kuriru kada paket stigne, bez kartice i bez avansa. Dostava je besplatna po celoj Srbiji: paket šaljemo u roku od 1–2 radna dana, a kurir obično isporučuje dan ili dva posle slanja. Ako veličina ne odgovara, zamena je besplatna u roku od ${SIZE_EXCHANGE.days} dana.`,
      link: { to: "/faq", label: "Sva pitanja o kupovini" },
    },
    {
      q: "Gde mogu da kupim EXIT farmerke u radnji?",
      a: `Naše farmerke prodaju butici i predstavnici u ${PLACE_COUNT} gradova u Srbiji, Bosni i Hercegovini i Crnoj Gori. Spisak gradova je na mapi prodajnih mesta.`,
      link: { to: "/prodajna-mesta", label: "Mapa prodajnih mesta" },
    },
  );
  return questions;
}

/** FAQPage for the same questions the page shows (Google no longer draws FAQ results, but reads the markup). */
export function homeFaqSchema(questions: HomeQuestion[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${BRAND.url}/#pitanja`,
    url: `${BRAND.url}/`,
    inLanguage: "sr-Latn",
    mainEntity: questions.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };
}
