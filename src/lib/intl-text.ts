import { BRAND, MANUFACTURING, SIZE_EXCHANGE, WITHDRAWAL } from "./brand";
import type { IntlPage, Lang } from "./intl";

const { employees, averageMonthlyJeans } = MANUFACTURING;
type QA = { q: string; a: string };

const en = {
  locale: "en_GB",
  skip: "Skip to content",
  nav: { shop: "All models", help: "Sizes and ordering", production: "Manufacturing" },
  language: "Language",
  meta: {
    home: {
      title: "EXIT Denim: men's jeans made in Serbia since 1991",
      description:
        "Men's jeans from Novi Pazar, Serbia. Comfortable fits with room in the thighs, sizes 31 to 40, numbered like Levi's.",
    },
    shop: {
      title: "Men's jeans | EXIT Denim",
      description:
        "All EXIT models in one place: Regular Slim, Regular straight leg, Bootcut, Cropped and more. Waist sizes 31 to 40, made in Serbia.",
    },
    help: {
      title: "Jeans sizes, fits and how to order | EXIT Denim",
      description:
        "EXIT sizes follow Levi's waist numbers. How to pick a fit, how ordering works in Serbia and what to do if you live abroad.",
    },
    production: { title: "", description: "" },
  } as Record<IntlPage, { title: string; description: string }>,
  hero: {
    title: "Jeans you can sit down in.",
    lead: "Room in the thighs, a little stretch, clean colours. Cut and sewn in Novi Pazar, Serbia, since 1991.",
    cta: "See all models",
    second: "Find your size",
    alt: "Man in an EXIT denim shirt and jeans, studio photo",
  },
  models: { title: "Start with the comfortable fits", all: "All models" },
  fits: {
    title: "Pick the fit first",
    lead: "If jeans pull when you crouch, the size is often not the problem. Try a roomier cut before you take a bigger number.",
  },
  workshop: {
    title: "We make them ourselves",
    text: `EXIT is not a label on someone else's stock. ${employees} people work in Novi Pazar, and we use Jeanologia laser technology for finishing.`,
    facts: [
      [String(BRAND.foundedYear), "the year the brand started"],
      [`about ${averageMonthlyJeans.toLocaleString("en-GB")}`, "pairs of jeans a month"],
      ["31 to 40", "waist sizes"],
    ],
    alt: "Man in a denim jacket and jeans in front of a shipping container",
  },
  brands: {
    title: "Need jeans for your own label or shop?",
    text: "We also produce for other brands and supply shops. Quantities, prices and lead times are agreed directly.",
    cta: "Manufacturing",
  },
  shop: {
    title: "All models",
    lead: "Prices are in Serbian dinars. The euro amount is a guide.",
    all: "All",
    count: (n: number) => `${n} ${n === 1 ? "model" : "models"}`,
    soldOut: "Sold out",
    down: "The models did not load. Please try again in a few minutes.",
  },
  product: {
    about: "about",
    sizes: "Waist size",
    sizesNote: "Numbered like Levi's. Crossed-out sizes are sold out.",
    pick: "Choose a size to add it to your message.",
    order: "Order on WhatsApp",
    orderNote:
      "You write to us, we confirm the size, the price and the delivery. Nothing is charged here.",
    serbia: "Delivery address in Serbia? Order in the Serbian shop",
    fit: "Fit",
    fabric: "Fabric",
    weight: "Weight",
    care: "Care",
    careText: "Wash inside out at 30 °C with similar colours.",
    similar: "More in this fit",
    photo: "photo",
    message: (name: string, size: string | null, url: string) =>
      `Hello, I am interested in ${name}${size ? `, size ${size}` : ""}. My delivery country is: \n${url}`,
    notFound: "This model is not available",
  },
  help: {
    title: "Sizes and ordering",
    lead: "Two minutes here save you a parcel in the wrong size.",
    sizeTitle: "Your size",
    sizeText:
      "EXIT numbers follow Levi's waist sizes. If your Levi's say W33, start with 33 and treat it as a guide, because the same number sits differently from fit to fit. We make 31, 32, 33, 34, 36, 38 and 40. Not every model is in stock in every size; the model page shows what is left.",
    sizeAsk:
      "Not sure? Lay a pair of jeans that fits you well flat on a table, measure the waistband from edge to edge without stretching it, and send us that number on WhatsApp with your height, weight and usual size. We have not measured our chinos, cargo trousers and bootcut jeans yet, so please ask us about those before you choose.",
    length:
      "Leg length differs by model and by height. Many customers have the hem taken up by a tailor. Try the jeans on first, because we cannot exchange a shortened pair for another size.",
    fitTitle: "The fits",
    orderTitle: "How to order",
    serbiaTitle: "Delivery in Serbia",
    serbia: `Order in the Serbian shop. Delivery is free and you pay the courier in cash. Size exchange is free within ${SIZE_EXCHANGE.days} days.`,
    serbiaCta: "Open the Serbian shop",
    abroadTitle: "Delivery abroad",
    abroad:
      "The online checkout is set up for Serbia. If you live elsewhere, write to us with the model, the size and your country. We will tell you whether we can send it, how, and what it costs in total before you decide.",
    abroadCta: "Write on WhatsApp",
    abroadMessage: "Hello, I would like to order EXIT jeans. Model, size and country: ",
    faqTitle: "Common questions",
    contactTitle: "Contact",
  },
  faq: [
    { q: "Do EXIT sizes match Levi's?", a: "The waist number follows Levi's: if you wear W34, start with 34. It is a guide, not a guarantee, because the same number sits differently from fit to fit." },
    { q: "Which fit is best for strong thighs?", a: "Regular with a straight leg gives the most room. Regular Slim is the next step: room in the thigh and a light taper below the knee. Slim is narrower." },
    { q: "What are the jeans made of?", a: "Most models are 98% cotton and 2% elastane, in denim of around 12 oz. The exact composition is on each model page." },
    { q: "How much do they cost?", a: "Most jeans and chinos cost 5,990 RSD (about €51), models with distressed details 6,990 RSD (about €59) and cargo trousers 7,500 RSD (about €64). These are prices in the Serbian shop." },
    { q: "Do you deliver outside Serbia?", a: "The online checkout is for Serbia. For other countries, write to us on WhatsApp and we will tell you what is possible and the full cost before you order." },
    { q: "Can I return an online order?", a: `Orders from the Serbian online shop can be cancelled within ${WITHDRAWAL.days} days of delivery under the shop's terms. The buyer pays the cost of sending the goods back.` },
  ] as QA[],
  footer: {
    line: "Men's jeans and trousers from Novi Pazar, Serbia. Since 1991.",
    company: "Company",
    taxId: "Tax ID (PIB)",
    reg: "Company number",
    terms: "Terms of purchase (Serbian)",
    privacy: "Privacy policy (Serbian)",
    country: "Serbia",
  },
  cookies: {
    label: "Cookie settings",
    text: "We use Google Ads cookies to measure orders from ads and show more relevant ads. You can change your choice at any time.",
    more: "Privacy policy (Serbian)",
    yes: "Accept",
    no: "Decline",
  },
};

export type IntlText = typeof en;

const de: IntlText = {
  locale: "de_DE",
  skip: "Zum Inhalt",
  nav: { shop: "Alle Modelle", help: "Größen und Bestellung", production: "Produktion" },
  language: "Sprache",
  meta: {
    home: {
      title: "EXIT Denim: Herrenjeans aus Serbien seit 1991",
      description:
        "Herrenjeans aus Novi Pazar, Serbien. Bequeme Schnitte mit Platz am Oberschenkel, Größen 31 bis 40, nummeriert wie Levi's.",
    },
    shop: {
      title: "Herrenjeans | EXIT Denim",
      description:
        "Alle EXIT Modelle auf einen Blick: Regular Slim, Regular mit geradem Bein, Bootcut, Cropped und mehr. Bundweiten 31 bis 40, hergestellt in Serbien.",
    },
    help: {
      title: "Jeansgrößen, Schnitte und Bestellung | EXIT Denim",
      description:
        "EXIT Größen folgen den Bundweiten von Levi's. So findest du den Schnitt, so läuft die Bestellung in Serbien und so fragst du aus dem Ausland an.",
    },
    production: {
      title: "Jeans-Produktion in Serbien, auch Private Label | EXIT Denim",
      description:
        "EXIT Denim aus Novi Pazar fertigt Jeans und Hosen für eigene Marken und Händler: rund 5.000 Jeans im Monat, 35 Mitarbeiter, Export in die EU.",
    },
  },
  hero: {
    title: "Jeans, in denen man auch sitzen kann.",
    lead: "Platz am Oberschenkel, etwas Stretch, klare Farben. Zugeschnitten und genäht in Novi Pazar, Serbien, seit 1991.",
    cta: "Alle Modelle ansehen",
    second: "Größe finden",
    alt: "Mann in EXIT Jeanshemd und Jeans, Studiofoto",
  },
  models: { title: "Zuerst die bequemen Schnitte", all: "Alle Modelle" },
  fits: {
    title: "Erst der Schnitt, dann die Größe",
    lead: "Wenn die Jeans in der Hocke spannt, liegt es oft nicht an der Größe. Probiere erst einen weiteren Schnitt, bevor du eine Nummer größer nimmst.",
  },
  workshop: {
    title: "Wir nähen selbst",
    text: `EXIT ist kein Etikett auf fremder Ware. In Novi Pazar arbeiten ${employees} Menschen, und beim Finish nutzen wir Lasertechnik von Jeanologia.`,
    facts: [
      [String(BRAND.foundedYear), "Gründung der Marke"],
      [`rund ${averageMonthlyJeans.toLocaleString("de-DE")}`, "Jeans im Monat"],
      ["31 bis 40", "Bundweiten"],
    ],
    alt: "Mann in Jeansjacke und Jeans vor einem Container",
  },
  brands: {
    title: "Jeans für deine Marke oder dein Geschäft?",
    text: "Wir fertigen auch für andere Marken und beliefern Händler. Mengen, Preise und Termine klären wir direkt.",
    cta: "Zur Produktion",
  },
  shop: {
    title: "Alle Modelle",
    lead: "Preise in serbischen Dinar. Der Eurobetrag dient zur Orientierung.",
    all: "Alle",
    count: (n: number) => `${n} ${n === 1 ? "Modell" : "Modelle"}`,
    soldOut: "Ausverkauft",
    down: "Die Modelle wurden nicht geladen. Bitte versuche es in ein paar Minuten erneut.",
  },
  product: {
    about: "etwa",
    sizes: "Bundweite",
    sizesNote: "Nummeriert wie bei Levi's. Durchgestrichene Größen sind ausverkauft.",
    pick: "Wähle eine Größe, dann steht sie gleich in deiner Nachricht.",
    order: "Per WhatsApp bestellen",
    orderNote:
      "Du schreibst uns, wir bestätigen Größe, Preis und Versand. Hier wird nichts abgebucht.",
    serbia: "Lieferadresse in Serbien? Zum serbischen Shop",
    fit: "Schnitt",
    fabric: "Material",
    weight: "Stoffgewicht",
    care: "Pflege",
    careText: "Auf links bei 30 °C mit ähnlichen Farben waschen.",
    similar: "Mehr in diesem Schnitt",
    photo: "Foto",
    message: (name: string, size: string | null, url: string) =>
      `Hallo, ich interessiere mich für: ${name}${size ? `, Größe ${size}` : ""}. Mein Lieferland ist: \n${url}`,
    notFound: "Dieses Modell ist nicht verfügbar",
  },
  help: {
    title: "Größen und Bestellung",
    lead: "Zwei Minuten hier ersparen dir ein Paket in der falschen Größe.",
    sizeTitle: "Deine Größe",
    sizeText:
      "Die Nummern bei EXIT folgen den Bundweiten von Levi's. Steht bei deiner Levi's W33, fang mit 33 an. Das ist ein Richtwert, denn dieselbe Nummer sitzt nicht in jedem Schnitt gleich. Es gibt 31, 32, 33, 34, 36, 38 und 40. Nicht jedes Modell ist in jeder Größe da; was noch auf Lager ist, siehst du beim Modell.",
    sizeAsk:
      "Unsicher? Leg eine Jeans, die dir gut passt, flach auf den Tisch, miss den Bund von Kante zu Kante, ohne ihn zu dehnen, und schick uns das Maß per WhatsApp, dazu Körpergröße, Gewicht und deine übliche Größe. Chinos, Cargohosen und Bootcut haben wir noch nicht ausgemessen, frag uns dort bitte vor der Auswahl.",
    length:
      "Die Beinlänge hängt vom Modell und von deiner Körpergröße ab. Viele Kunden lassen den Saum beim Schneider kürzen. Probiere die Jeans vorher an, denn ein gekürztes Paar können wir nicht gegen eine andere Größe tauschen.",
    fitTitle: "Die Schnitte",
    orderTitle: "So bestellst du",
    serbiaTitle: "Lieferung in Serbien",
    serbia: `Bestelle im serbischen Shop. Der Versand ist kostenlos, bezahlt wird bar beim Kurier. Der Größentausch ist innerhalb von ${SIZE_EXCHANGE.days} Tagen kostenlos.`,
    serbiaCta: "Zum serbischen Shop",
    abroadTitle: "Lieferung ins Ausland",
    abroad:
      "Die Kasse im Shop ist für Serbien eingerichtet. Wohnst du woanders, schreib uns Modell, Größe und Land. Wir sagen dir, ob und wie wir liefern können und was es insgesamt kostet, bevor du dich entscheidest.",
    abroadCta: "Per WhatsApp schreiben",
    abroadMessage: "Hallo, ich möchte EXIT Jeans bestellen. Modell, Größe und Land: ",
    faqTitle: "Häufige Fragen",
    contactTitle: "Kontakt",
  },
  faq: [
    { q: "Entsprechen die Größen denen von Levi's?", a: "Die Bundweite folgt Levi's: Trägst du dort W34, fang mit 34 an. Das ist ein Richtwert und keine Garantie, denn dieselbe Nummer sitzt nicht in jedem Schnitt gleich." },
    { q: "Welcher Schnitt passt bei kräftigen Oberschenkeln?", a: "Am meisten Platz bietet Regular mit geradem Bein. Danach kommt Regular Slim: Platz am Oberschenkel, ab dem Knie leicht schmaler. Slim ist enger." },
    { q: "Woraus bestehen die Jeans?", a: "Die meisten Modelle bestehen aus 98 % Baumwolle und 2 % Elasthan, der Denim wiegt etwa 12 oz. Die genaue Zusammensetzung steht bei jedem Modell." },
    { q: "Was kosten die Jeans?", a: "Die meisten Jeans und Chinos kosten 5.990 RSD (etwa 51 €), Modelle mit Destroyed-Details 6.990 RSD (etwa 59 €) und Cargohosen 7.500 RSD (etwa 64 €). Das sind die Preise im serbischen Shop." },
    { q: "Liefert ihr außerhalb von Serbien?", a: "Die Kasse im Shop ist für Serbien. Für andere Länder schreib uns per WhatsApp. Wir sagen dir vor der Bestellung, was möglich ist und was es insgesamt kostet." },
    { q: "Kann ich eine Online-Bestellung zurückgeben?", a: `Bestellungen aus dem serbischen Onlineshop kannst du nach dessen Bedingungen innerhalb von ${WITHDRAWAL.days} Tagen nach Erhalt widerrufen. Die Kosten der Rücksendung trägt der Käufer.` },
  ],
  footer: {
    line: "Herrenjeans und Hosen aus Novi Pazar, Serbien. Seit 1991.",
    company: "Anbieter",
    taxId: "Steuernummer (PIB)",
    reg: "Registernummer (MB)",
    terms: "Kaufbedingungen (Serbisch)",
    privacy: "Datenschutz (Serbisch)",
    country: "Serbien",
  },
  cookies: {
    label: "Cookie-Einstellungen",
    text: "Wir verwenden Cookies von Google Ads, um Bestellungen über Anzeigen zu messen und passendere Anzeigen zu zeigen. Du kannst deine Wahl jederzeit ändern.",
    more: "Datenschutz (Serbisch)",
    yes: "Akzeptieren",
    no: "Ablehnen",
  },
};

export const INTL_TEXT: Record<Lang, IntlText> = { en, de };
