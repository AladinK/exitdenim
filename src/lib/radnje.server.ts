// Mreža EXIT radnji i butika. SAMO ZA SERVER: vlasnik, 24. 12. 2026: „da bi se lista butika i sajtovi
// butika videli, korisnik mora da bude logovan na biznis nalog“. Ne uvozite ovaj fajl u kod za
// pregledač; podaci izlaze isključivo kroz getStoreNetwork (radnje.functions.ts), posle provere
// odobrenog naloga. Adrese i telefoni su sa Google profila radnji (22. 12. 2026). Pljevlja nisu
// dodata: Google na adresi Kralja Petra 55 vodi EXIT kao trajno zatvoren (čeka potvrdu vlasnika).
import type { Country, Place, StoreCity, StoreMedia, WeekHours } from "./radnje";

const wk = (open: string, close: string, sat: [string, string] | null): WeekHours => [
  [open, close],
  [open, close],
  [open, close],
  [open, close],
  [open, close],
  sat,
  null,
];

export const STORE_CITIES: StoreCity[] = [
  {
    slug: "leskovac",
    name: "Leskovac",
    country: "RS",
    stores: [
      {
        slug: "leskovac-exit-shop",
        name: "EXIT Shop",
        street: "Bulevar Oslobođenja 105",
        postalCode: "16000",
        phone: "063 727 6777",
        phoneE164: "+381637276777",
        lat: 42.9966329,
        lon: 21.9511623,
        placeId: "ChIJRSW77lKdVUcRnHVvXhD52VY",
        instagram: "https://www.instagram.com/exit__shop/",
        offer: [
          "Odela i sakoi",
          "Košulje",
          "Pantalone",
          "Kožne cipele i mokasine",
          "Kaiševi i novčanici",
        ],
        hours: wk("09:00", "21:00", ["09:00", "15:00"]),
      },
      {
        slug: "leskovac-egzit-sop",
        name: "Egzit šop",
        street: "Južnomoravskih brigada 28",
        postalCode: "16000",
        phone: "063 112 1010",
        phoneE164: "+381631121010",
        lat: 42.9953683,
        lon: 21.9433718,
        placeId: "ChIJnUJldU6dVUcRzEMiQprS1gM",
        hours: wk("09:00", "21:00", ["09:00", "21:00"]),
      },
    ],
    local:
      "Leskovac je grad sa dugom tradicijom tekstila, pa se ovde dobro zna razlika između farmerki koje izdrže i onih koje posle nekoliko pranja izgube oblik. EXIT farmerke šijemo od 1991. u sopstvenoj radionici u Novom Pazaru, pa kroj i broj ostaju isti od serije do serije: kad jednom nađete svoj broj u nekoj od dve leskovačke radnje, isti možete mirno da poručite i online. Dostava stiže i u Vučje, Grdelicu, Lebane i Bojnik.",
  },
  {
    slug: "loznica",
    name: "Loznica",
    country: "RS",
    stores: [
      {
        slug: "loznica",
        name: "EXIT",
        street: "Pašićeva 4",
        postalCode: "15300",
        phone: "015 892 241",
        phoneE164: "+38115892241",
        lat: 44.532854,
        lon: 19.2238799,
        placeId: "ChIJl4v8T5lhWUcRS3QW9wDd6-k",
        instagram: "https://www.instagram.com/exitloznica/",
        offer: ["Farmerke", "Pantalone", "Odela i sakoi", "Jakne", "Patike i cipele", "Torbe"],
        hours: wk("08:00", "20:00", ["08:00", "18:00"]),
      },
    ],
    local:
      "U Loznici je EXIT u Pašićevoj ulici, u samom centru. Radnja je blizu granice sa BiH, pa ovde svraćaju i kupci iz Malog Zvornika i okoline kad traže farmerke domaće izrade.",
  },
  {
    slug: "zvornik",
    name: "Zvornik",
    country: "BA",
    stores: [
      {
        slug: "zvornik",
        name: "EXIT",
        street: "Svetog Save 14",
        postalCode: "75400",
        phone: "066 829 662",
        phoneE164: "+38766829662",
        lat: 44.3855738,
        lon: 19.1032958,
        placeId: "ChIJ30B0DRBpWUcRgrwXUyLGhxg",
        instagram: "https://www.instagram.com/exit_shop_zvornik/",
        offer: [
          "Odijela",
          "Košulje",
          "Farmerke",
          "Jakne i kaputi",
          "Patike i cipele",
          "Ženska garderoba",
        ],
        hours: wk("08:00", "20:00", ["09:00", "18:00"]),
      },
    ],
    local:
      "U Zvorniku EXIT radnju nalazite u ulici Svetog Save 14. To je najbliža EXIT adresa za kupce iz istočne Bosne, a preko Drine je i EXIT u Loznici.",
  },
  {
    slug: "bijeljina",
    name: "Bijeljina",
    country: "BA",
    stores: [
      {
        slug: "bijeljina",
        name: "EXIT Shop",
        street: "Gavrila Principa 5B",
        postalCode: "76300",
        instagram: "https://www.instagram.com/exit_bijeljina/",
        offer: [
          "Farmerke",
          "Odijela i sakoi",
          "Košulje",
          "Džemperi",
          "Jakne i kaputi",
          "Patike i cipele",
        ],
      },
    ],
    local:
      "EXIT Shop u Bijeljini je u ulici Gavrila Principa 5B. Bijeljina leži između Drine i Save, pa je ova radnja na dohvat ruke i kupcima iz Ugljevika, Janje i ostatka Semberije. Ako vašeg broja nema na polici, pitajte i u EXIT radnji u Zvorniku.",
  },
  {
    slug: "posusje",
    name: "Posušje",
    country: "BA",
    stores: [
      {
        slug: "posusje",
        name: "Modna kuća EXIT",
        street: "Ante Starčevića 6",
        postalCode: "88240",
        lat: 43.4736084,
        lon: 17.3288549,
        placeId: "ChIJXxX6KhsnSxMR-KpOdWhq3TU",
        instagram: "https://www.instagram.com/modnakuca_exit_posusje/",
        offer: ["Muška odjeća", "Ženska odjeća", "Dječja odjeća", "Odijela", "Obuća", "Torbe"],
        hours: wk("08:30", "20:00", ["08:30", "19:30"]),
      },
    ],
    local:
      "Modna kuća EXIT je u glavnoj ulici u Posušju, Ante Starčevića 6. Uz farmerke ovde možete da složite i celu kombinaciju: u ponudi su i košulje, sakoi, odijela i obuća. EXIT farmerke imaju i butici u Grudama, Širokom Brijegu i Ljubuškom.",
  },
  {
    slug: "doboj",
    name: "Doboj",
    country: "BA",
    stores: [
      {
        slug: "doboj",
        name: "Butik EXIT",
        street: "Cara Dušana 13A",
        postalCode: "74000",
        phone: "+387 53 962 615",
        phoneE164: "+38753962615",
        lat: 44.7306066,
        lon: 18.0850858,
        placeId: "ChIJCwxcHACDXkcRNAtq05xADeE",
        instagram: "https://www.instagram.com/exitdoboj/",
        offer: [
          "Odijela i sakoi",
          "Košulje",
          "Farmerke",
          "Džemperi",
          "Kaputi i jakne",
          "Patike i cipele",
        ],
        hours: wk("09:00", "21:00", ["09:00", "17:00"]),
      },
    ],
    local:
      "Butik EXIT u Doboju drži isključivo mušku garderobu, u ulici Cara Dušana 13A. Doboj je raskrsnica puteva između Sarajeva, Tuzle i Banje Luke, pa se ovde lako svraća i usput. Pre dolaska pozovite i pitajte da li imaju vaš broj.",
  },
  {
    slug: "vranje",
    name: "Vranje",
    country: "RS",
    stores: [
      {
        slug: "vranje",
        name: "Exit Shop Vranje",
        street: "Kralja Stefana Prvovenčanog 117",
        postalCode: "17500",
        phone: "066 607 7799",
        phoneE164: "+381666077799",
        lat: 42.5499628,
        lon: 21.8991232,
        placeId: "ChIJnRN9ZoMfVRMRMOZKuDvHLXc",
        instagram: "https://www.instagram.com/butik_exit/",
        offer: ["Muška garderoba", "Muška obuća", "Ženska garderoba"],
        hours: wk("10:00", "20:00", ["10:00", "16:00"]),
      },
    ],
    local:
      "Exit Shop Vranje je u ulici Kralja Stefana Prvovenčanog. Za jug Srbije to je, uz dve radnje u Leskovcu, mesto gde EXIT farmerke možete da probate pre kupovine.",
  },
  {
    slug: "sid",
    name: "Šid",
    country: "RS",
    stores: [
      {
        slug: "sid",
        name: "Boutique EXIT",
        street: "Karađorđeva 35",
        postalCode: "22240",
        phone: "064 486 6746",
        phoneE164: "+381644866746",
        lat: 45.1258655,
        lon: 19.2245007,
        placeId: "ChIJMRyHGxmDW0cRJZM67SZ83ps",
        instagram: "https://www.instagram.com/boutique.exit/",
        offer: [
          "Košulje od lana i pamuka",
          "Džemperi i rolke",
          "Jakne i prsluci",
          "Muška i ženska garderoba",
        ],
        hours: wk("08:00", "20:00", ["08:00", "14:00"]),
      },
    ],
    local:
      "U Šidu je Boutique EXIT u Karađorđevoj ulici. Za kupce iz zapadnog Srema to je najbliža radnja gde mogu da probaju kroj, a online porudžbina stiže na adresu bez troška dostave.",
  },
  {
    slug: "backa-palanka",
    name: "Bačka Palanka",
    country: "RS",
    stores: [
      {
        slug: "backa-palanka",
        name: "Best fashion „Exit“",
        street: "Milana Kurepe 1",
        postalCode: "21400",
        phone: "065 959 5120",
        phoneE164: "+381659595120",
        lat: 45.2496264,
        lon: 19.3844141,
        placeId: "ChIJydLGVBR6W0cRPUuhzJ0efcA",
        hours: wk("09:00", "21:00", ["09:00", "16:00"]),
      },
    ],
    local:
      "U Bačkoj Palanci EXIT farmerke drži radnja Best fashion „Exit“ u ulici Milana Kurepe. Ko je iz Novog Sada ili okolnih mesta, a želi da proba pre kupovine, ovo mu je najbliža EXIT adresa.",
  },
  {
    slug: "bijelo-polje",
    name: "Bijelo Polje",
    country: "ME",
    stores: [
      {
        slug: "bijelo-polje",
        name: "Butik „Exit“",
        street: "Ulica slobode",
        postalCode: "84000",
        lat: 43.0347565,
        lon: 19.747273,
        placeId: "ChIJAZ0BnlCjUhMRH7d1Qd12mGU",
        instagram: "https://www.instagram.com/exit.shop/",
        offer: ["Farmerke", "Odijela", "Jakne", "Duksevi", "Patike i cipele"],
        hours: wk("09:00", "21:00", null),
      },
    ],
    local:
      "U Bijelom Polju butik „Exit“ je u Ulici slobode, kod hotela Rada. EXIT je u Bijelom Polju prisutan bar od 2015.",
  },
];

// Gradovi u kojima EXIT farmerke prodaju butici ili predstavnici (spisak od vlasnika, 26. 11. 2026;
// Lazarevac i Rožaje skinuti 23. 12. 2026). Koordinate su centri mesta (GeoNames / Wikipedia).
// Novi grad se dodaje samo ovde: mapa sama računa položaj.
export const PLACES: Record<Country, Place[]> = {
  Srbija: [
    { name: "Aranđelovac", lat: 44.3069, lon: 20.56 },
    { name: "Arilje", lat: 43.7531, lon: 20.0956 },
    { name: "Bajina Bašta", lat: 43.9708, lon: 19.5675 },
    { name: "Bačka Palanka", lat: 45.2497, lon: 19.3966 },
    { name: "Bačka Topola", lat: 45.8152, lon: 19.6318 },
    { name: "Bor", lat: 44.0749, lon: 22.0959 },
    { name: "Brus", lat: 43.3836, lon: 21.0331 },
    { name: "Ivanjica", lat: 43.5803, lon: 20.2311 },
    { name: "Jagodina", lat: 43.9771, lon: 21.2612 },
    { name: "Kragujevac", lat: 44.0167, lon: 20.9167 },
    { name: "Kuršumlija", lat: 43.1383, lon: 21.2734 },
    { name: "Lajkovac", lat: 44.3694, lon: 20.1653 },
    { name: "Leskovac", lat: 42.9981, lon: 21.9461 },
    { name: "Loznica", lat: 44.5338, lon: 19.2236 },
    { name: "Ljubovija", lat: 44.1894, lon: 19.3767 },
    { name: "Negotin", lat: 44.2264, lon: 22.5308 },
    { name: "Niš", lat: 43.3247, lon: 21.9033 },
    { name: "Odžaci", lat: 45.5067, lon: 19.2611 },
    { name: "Petrovac na Mlavi", lat: 44.3769, lon: 21.4192 },
    { name: "Pirot", lat: 43.1531, lon: 22.5861 },
    { name: "Priboj", lat: 43.5831, lon: 19.5252 },
    { name: "Sjenica", lat: 43.2731, lon: 19.9994 },
    { name: "Smederevska Palanka", lat: 44.3655, lon: 20.9589 },
    { name: "Surdulica", lat: 42.6906, lon: 22.1708 },
    { name: "Šid", lat: 45.1283, lon: 19.2264 },
    { name: "Ub", lat: 44.4561, lon: 20.0739 },
    { name: "Valjevo", lat: 44.2751, lon: 19.8982 },
    { name: "Velika Plana", lat: 44.3339, lon: 21.0768 },
    { name: "Veliki Crljeni", lat: 44.4672, lon: 20.2839 },
    { name: "Vranje", lat: 42.5514, lon: 21.9003 },
    { name: "Vrčin", lat: 44.6685, lon: 20.5933 },
    { name: "Zaječar", lat: 43.9036, lon: 22.2641 },
  ],
  "Bosna i Hercegovina": [
    { name: "Banja Luka", lat: 44.7784, lon: 17.1939 },
    { name: "Bijeljina", lat: 44.7587, lon: 19.2144 },
    { name: "Bileća", lat: 42.8764, lon: 18.4297 },
    { name: "Bratunac", lat: 44.1846, lon: 19.3309 },
    { name: "Brčko", lat: 44.87, lon: 18.8101 },
    { name: "Čapljina", lat: 43.1214, lon: 17.6844 },
    { name: "Doboj", lat: 44.7318, lon: 18.087 },
    { name: "Foča", lat: 43.5065, lon: 18.7785 },
    { name: "Gradiška", lat: 45.1448, lon: 17.2545 },
    { name: "Grude", lat: 43.3721, lon: 17.4145 },
    { name: "Ljubuški", lat: 43.1969, lon: 17.545 },
    { name: "Posušje", lat: 43.4728, lon: 17.3262 },
    { name: "Prijedor", lat: 44.9799, lon: 16.714 },
    { name: "Prnjavor", lat: 44.8702, lon: 17.6626 },
    { name: "Sokolac", lat: 43.9382, lon: 18.8008 },
    { name: "Široki Brijeg", lat: 43.3829, lon: 17.5942 },
    { name: "Zvornik", lat: 44.386, lon: 19.1025 },
  ],
  "Crna Gora": [
    { name: "Bar", lat: 42.0937, lon: 19.0984 },
    { name: "Berane", lat: 42.8425, lon: 19.8733 },
    { name: "Bijelo Polje", lat: 43.0383, lon: 19.7476 },
    { name: "Danilovgrad", lat: 42.5538, lon: 19.1461 },
    { name: "Mojkovac", lat: 42.9604, lon: 19.5833 },
    { name: "Nikšić", lat: 42.7731, lon: 18.9445 },
    { name: "Pljevlja", lat: 43.3567, lon: 19.3584 },
    { name: "Podgorica", lat: 42.4411, lon: 19.2636 },
    { name: "Ulcinj", lat: 41.9294, lon: 19.2244 },
  ],
};

// Fotografije i snimci radnji za /radnja/<slug>, gradske stranice i sitemap.
// Vlasnik je 23. 12. 2026. potvrdio da su butici njegovi i tražio da se njihov sadržaj sa
// Instagrama i Google profila stavi na njihove stranice. Uzeto je samo ono što su radnje same
// objavile: nema fotografija koje su na Google dodali posetioci, lica kupaca, AI slika,
// plakata ni isteklih popusta. Kod Loznice je prva fotografija panorama složena iz njihovog snimka.

const media = (
  slug: string,
  file: string,
  items: [width: number, height: number, smallWidth: number, alt: string][],
  video?: { width: number; height: number; seconds: number },
  focus?: string,
): StoreMedia => {
  const base = `/media/radnje/${slug}/${file}`;
  return {
    photos: items.map(([width, height, smallWidth, alt], i) => ({
      src: `${base}-${i + 1}.webp`,
      small: `${base}-${i + 1}-m.webp`,
      smallWidth,
      width,
      height,
      alt,
    })),
    share: `${base}-share.jpg`,
    ...(focus ? { focus } : {}),
    ...(video ? { video: { src: `${base}-obilazak.mp4`, ...video } } : {}),
  };
};

export const STORE_MEDIA: Record<string, StoreMedia> = {
  bijeljina: media("bijeljina", "exit-bijeljina", [
    [1200, 1600, 560, "Izlog radnje EXIT u Bijeljini uveče, sa muškim kombinacijama na lutkama"],
    [1000, 1333, 560, "Zid sa složenim farmerkama i majicama u radnji EXIT Bijeljina"],
    [1000, 1333, 560, "Košulje i svetlo odijelo u radnji EXIT Bijeljina"],
    [1000, 1333, 560, "Sakoi i košulje na policama u radnji EXIT Bijeljina"],
    [1000, 1333, 560, "Kasa u novom enterijeru radnje EXIT Bijeljina"],
    [1000, 1333, 560, "Pantalone na vješalicama i majice u radnji EXIT Bijeljina"],
    [1000, 1333, 560, "Zid sa patikama u radnji EXIT Bijeljina"],
  ]),
  doboj: media(
    "doboj",
    "butik-exit-doboj",
    [
      [720, 1216, 560, "Ulaz i osvetljen znak butika EXIT u Doboju uveče"],
      [1000, 1232, 560, "Izlog butika EXIT u Doboju danju, u ulici Cara Dušana"],
      [720, 1216, 560, "Sakoi i košulje u butiku EXIT Doboj"],
      [720, 1216, 560, "Dve muške kombinacije u izlogu butika EXIT Doboj"],
      [720, 1280, 560, "Crni sako i sive pantalone na lutki u butiku EXIT Doboj"],
      [1000, 1333, 560, "Crne patike na postolju u butiku EXIT Doboj"],
      [1000, 1333, 560, "Braon patike u butiku EXIT Doboj"],
    ],
    { width: 720, height: 1202, seconds: 19 },
    "50% 0%",
  ),
  loznica: media(
    "loznica",
    "exit-loznica",
    [
      [1095, 930, 560, "Izlog radnje EXIT u Pašićevoj ulici u Loznici uveče"],
      [720, 1280, 560, "Zid sa farmerkama u radnji EXIT Loznica"],
      [720, 1280, 560, "Kasa i enterijer radnje EXIT Loznica"],
      [720, 1280, 560, "Složene farmerke i pantalone na policama u radnji EXIT Loznica"],
      [720, 1280, 560, "Sivi sako i crne pantalone na lutki u radnji EXIT Loznica"],
      [720, 1280, 560, "Patike na stolu u radnji EXIT Loznica"],
      [720, 1280, 560, "Svetlo odelo u radnji EXIT Loznica"],
    ],
    { width: 720, height: 1280, seconds: 28 },
    "86% 0%",
  ),
  zvornik: media("zvornik", "exit-zvornik", [
    [720, 1280, 560, "Lutka u svetloj košulji i EXIT majica u radnji EXIT Zvornik"],
    [720, 1280, 560, "Bež odijelo ispred zida sa kravatama u radnji EXIT Zvornik"],
    [720, 1280, 560, "Tamna jakna i farmerke na lutki u radnji EXIT Zvornik"],
    [720, 1280, 560, "Plava lanena košulja i svetle pantalone u radnji EXIT Zvornik"],
    [1000, 1247, 560, "Farmerke, prsluk i patike složeni u kombinaciju, EXIT Zvornik"],
    [720, 1280, 560, "Sivi kaput sa prslukom u radnji EXIT Zvornik"],
    [1000, 1333, 560, "Pantalone, kaiš, košulje i cipele složeni u kombinaciju, EXIT Zvornik"],
  ]),
  "leskovac-exit-shop": media("leskovac-exit-shop", "exit-shop-leskovac", [
    [1200, 1497, 560, "Dvoredna odela na zelenom zidu radnje EXIT Shop Leskovac"],
    [1000, 1333, 560, "Teget sako, košulje i cipele na stolu u radnji EXIT Shop Leskovac"],
    [1000, 1250, 560, "Sivo odelo na lutki u radnji EXIT Shop Leskovac"],
    [720, 1280, 560, "Nova kolekcija na stolu u radnji EXIT Shop Leskovac"],
    [1000, 1249, 560, "Kožne cipele, novčanik i kaiš, EXIT Shop Leskovac"],
    [1000, 1250, 560, "Dvoredno prugasto odelo na lutki u radnji EXIT Shop Leskovac"],
    [1000, 1000, 560, "Braon cipele na EXIT kutiji, EXIT Shop Leskovac"],
  ]),
  sid: media("sid", "boutique-exit-sid", [
    [1080, 1350, 560, "Plava EXIT košulja od lana i pamuka iz radnje Boutique EXIT Šid"],
    [1000, 1250, 560, "EXIT košulja dugih rukava od lana i pamuka, Boutique EXIT Šid"],
    [1000, 1250, 560, "Zelena EXIT košulja kratkih rukava, Boutique EXIT Šid"],
    [1000, 1250, 560, "Plava EXIT košulja kratkih rukava, Boutique EXIT Šid"],
    [1000, 1250, 560, "Bež EXIT košulja dugih rukava, Boutique EXIT Šid"],
  ]),
  "bijelo-polje": media("bijelo-polje", "butik-exit-bijelo-polje", [
    [720, 895, 560, "Sive patike ispred zelenog EXIT znaka u butiku u Bijelom Polju"],
    [480, 854, 480, "Zimske jakne na stalku u butiku EXIT u Bijelom Polju"],
    [360, 484, 360, "Police sa farmerkama i cipelama u butiku EXIT u Bijelom Polju"],
    [360, 484, 360, "Duksevi i jakne u butiku EXIT u Bijelom Polju"],
    [720, 1280, 560, "Sive patike i složene majice u butiku EXIT u Bijelom Polju"],
    [720, 1280, 560, "Trodelno odijelo na lutki ispred butika EXIT u Bijelom Polju"],
    [720, 895, 560, "Cipele i složene pantalone ispred znaka EXIT Black u Bijelom Polju"],
  ]),
};

export const storeMedia = (slug: string): StoreMedia | undefined => STORE_MEDIA[slug];
