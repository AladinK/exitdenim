// Gradske stranice „Muške farmerke <grad>“ (/muske-farmerke-<slug>), vlasnik ih je odobrio
// 22. 12. 2026. Radnje su EXIT shop radnje koje je vlasnik potvrdio kao svoje; adrese i
// telefoni su sa njihovih Google profila (22. 12. 2026). Ocene i broj recenzija se ne
// prikazuju. Dostava van Srbije se ne obećava: za BiH i Crnu Goru vlasnik još nije potvrdio
// uslove, pa te stranice upućuju samo na Viber/WhatsApp.

export type CityStore = {
  name: string;
  street: string;
  postalCode: string;
  phone?: string;
  /** E.164, za schema.org i tel: link. */
  phoneE164?: string;
  lat?: number;
  lon?: number;
  /** Google Maps place_id radnje; nema ga kad radnja nema Google profil. */
  placeId?: string;
  instagram?: string;
};

export type CityCountry = "RS" | "BA" | "ME";

export type CityPage = {
  slug: string;
  name: string;
  /** Lokativ: „u Leskovcu“. */
  inName: string;
  country: CityCountry;
  stores: CityStore[];
  /** Grad je na vlasnikovom spisku prodajnih mesta, ali bez potvrđene adrese za objavu. */
  listedPartner?: boolean;
  /** Pasus samo o tom gradu (ne ponavlja se na drugim stranicama). */
  local: string;
  /** Slugovi susednih gradskih stranica. */
  near: string[];
};

export const COUNTRY_NAME: Record<CityCountry, string> = {
  RS: "Srbija",
  BA: "Bosna i Hercegovina",
  ME: "Crna Gora",
};

export const CITY_PAGES: CityPage[] = [
  {
    slug: "leskovac",
    name: "Leskovac",
    inName: "Leskovcu",
    country: "RS",
    stores: [
      {
        name: "EXIT Shop",
        street: "Bulevar Oslobođenja 105",
        postalCode: "16000",
        phone: "063 727 6777",
        phoneE164: "+381637276777",
        lat: 42.9966329,
        lon: 21.9511623,
        placeId: "ChIJRSW77lKdVUcRnHVvXhD52VY",
        instagram: "https://www.instagram.com/exit__shop/",
      },
      {
        name: "Egzit šop",
        street: "Južnomoravskih brigada 28",
        postalCode: "16000",
        phone: "063 112 1010",
        phoneE164: "+381631121010",
        lat: 42.9953683,
        lon: 21.9433718,
        placeId: "ChIJnUJldU6dVUcRzEMiQprS1gM",
      },
    ],
    local:
      "Leskovac je grad sa dugom tradicijom tekstila, pa se ovde dobro zna razlika između farmerki koje izdrže i onih koje posle nekoliko pranja izgube oblik. EXIT farmerke šijemo od 1991. u sopstvenoj radionici u Novom Pazaru, pa kroj i broj ostaju isti od serije do serije: kad jednom nađete svoj broj u nekoj od dve leskovačke radnje, isti možete mirno da poručite i online. Dostava stiže i u Vučje, Grdelicu, Lebane i Bojnik.",
    near: ["vranje", "beograd", "novi-pazar"],
  },
  {
    slug: "lazarevac",
    name: "Lazarevac",
    inName: "Lazarevcu",
    country: "RS",
    stores: [
      {
        name: "EXIT",
        street: "Kralja Petra I 7",
        postalCode: "11550",
        phone: "011 811 0666",
        phoneE164: "+381118110666",
        lat: 44.3798941,
        lon: 20.2647489,
        placeId: "ChIJsV_KG-IBWkcR8DY2lWk8kJM",
        instagram: "https://www.instagram.com/exit_fashion/",
      },
    ],
    local:
      "EXIT radnja u Lazarevcu radi od 1998. i jedna je od najstarijih EXIT adresa. Ovde dolaze kupci iz Lazarevca, Velikih Crljena i okolnih sela da probaju farmerke na licu mesta, a mnogi posle isti broj poručuju online.",
    near: ["beograd", "loznica"],
  },
  {
    slug: "loznica",
    name: "Loznica",
    inName: "Loznici",
    country: "RS",
    stores: [
      {
        name: "EXIT",
        street: "Pašićeva 4",
        postalCode: "15300",
        phone: "015 892 241",
        phoneE164: "+38115892241",
        lat: 44.532854,
        lon: 19.2238799,
        placeId: "ChIJl4v8T5lhWUcRS3QW9wDd6-k",
      },
    ],
    local:
      "U Loznici je EXIT u Pašićevoj ulici, u samom centru. Radnja je blizu granice sa BiH, pa ovde svraćaju i kupci iz Malog Zvornika i okoline kad traže farmerke domaće izrade.",
    near: ["zvornik", "sid", "lazarevac"],
  },
  {
    slug: "zvornik",
    name: "Zvornik",
    inName: "Zvorniku",
    country: "BA",
    stores: [
      {
        name: "EXIT",
        street: "Svetog Save 14",
        postalCode: "75400",
        phone: "066 829 662",
        phoneE164: "+38766829662",
        lat: 44.3855738,
        lon: 19.1032958,
        placeId: "ChIJ30B0DRBpWUcRgrwXUyLGhxg",
      },
    ],
    local:
      "U Zvorniku EXIT radnju nalazite u ulici Svetog Save 14. To je najbliža EXIT adresa za kupce iz istočne Bosne, a preko Drine je i EXIT u Loznici.",
    near: ["bijeljina", "loznica"],
  },
  // Bijeljina, Posušje, Doboj: adrese dao vlasnik 22. 12. 2026. Posušje i Doboj se slažu sa Google
  // profilima; Bijeljina nema Google profil, pa nema koordinata. Pljevlja nisu dodata: Google
  // na adresi Kralja Petra 55 vodi EXIT kao trajno zatvoren (čeka potvrdu vlasnika).
  {
    slug: "bijeljina",
    name: "Bijeljina",
    inName: "Bijeljini",
    country: "BA",
    stores: [{ name: "EXIT Shop", street: "Gavrila Principa 5B", postalCode: "76300" }],
    local:
      "EXIT Shop u Bijeljini je u ulici Gavrila Principa 5B. Bijeljina leži između Drine i Save, pa je ova radnja na dohvat ruke i kupcima iz Ugljevika, Janje i ostatka Semberije. Ako vašeg broja nema na polici, pitajte i u EXIT radnji u Zvorniku.",
    near: ["zvornik", "doboj", "loznica"],
  },
  {
    slug: "posusje",
    name: "Posušje",
    inName: "Posušju",
    country: "BA",
    stores: [
      {
        name: "Modna kuća EXIT",
        street: "Ante Starčevića 6",
        postalCode: "88240",
        lat: 43.4736084,
        lon: 17.3288549,
        placeId: "ChIJXxX6KhsnSxMR-KpOdWhq3TU",
        instagram: "https://www.instagram.com/modnakuca_exit_posusje/",
      },
    ],
    local:
      "Modna kuća EXIT je u glavnoj ulici u Posušju, Ante Starčevića 6. Uz farmerke ovde možete da složite i celu kombinaciju: u ponudi su i košulje, sakoi, odijela i obuća. EXIT farmerke imaju i butici u Grudama, Širokom Brijegu i Ljubuškom.",
    near: ["doboj", "podgorica"],
  },
  {
    slug: "doboj",
    name: "Doboj",
    inName: "Doboju",
    country: "BA",
    stores: [
      {
        name: "Butik EXIT",
        street: "Cara Dušana 13A",
        postalCode: "74000",
        phone: "+387 53 962 615",
        phoneE164: "+38753962615",
        lat: 44.7306066,
        lon: 18.0850858,
        placeId: "ChIJCwxcHACDXkcRNAtq05xADeE",
        instagram: "https://www.instagram.com/exitdoboj/",
      },
    ],
    local:
      "Butik EXIT u Doboju drži isključivo mušku garderobu, u ulici Cara Dušana 13A. Doboj je raskrsnica puteva između Sarajeva, Tuzle i Banje Luke, pa se ovde lako svraća i usput. Pre dolaska pozovite i pitajte da li imaju vaš broj.",
    near: ["bijeljina", "zvornik", "posusje"],
  },
  {
    slug: "vranje",
    name: "Vranje",
    inName: "Vranju",
    country: "RS",
    stores: [
      {
        name: "Exit Shop Vranje",
        street: "Kralja Stefana Prvovenčanog 117",
        postalCode: "17500",
        phone: "066 607 7799",
        phoneE164: "+381666077799",
        lat: 42.5499628,
        lon: 21.8991232,
        placeId: "ChIJnRN9ZoMfVRMRMOZKuDvHLXc",
        instagram: "https://www.instagram.com/butik_exit/",
      },
    ],
    local:
      "Exit Shop Vranje je u ulici Kralja Stefana Prvovenčanog. Za jug Srbije to je, uz dve radnje u Leskovcu, mesto gde EXIT farmerke možete da probate pre kupovine.",
    near: ["leskovac"],
  },
  {
    slug: "sid",
    name: "Šid",
    inName: "Šidu",
    country: "RS",
    stores: [
      {
        name: "Boutique EXIT",
        street: "Karađorđeva 35",
        postalCode: "22240",
        phone: "064 486 6746",
        phoneE164: "+381644866746",
        lat: 45.1258655,
        lon: 19.2245007,
        placeId: "ChIJMRyHGxmDW0cRJZM67SZ83ps",
      },
    ],
    local:
      "U Šidu je Boutique EXIT u Karađorđevoj ulici. Za kupce iz zapadnog Srema to je najbliža radnja gde mogu da probaju kroj, a online porudžbina stiže na adresu bez troška dostave.",
    near: ["backa-palanka", "loznica"],
  },
  {
    slug: "backa-palanka",
    name: "Bačka Palanka",
    inName: "Bačkoj Palanci",
    country: "RS",
    stores: [
      {
        name: "Best fashion „Exit“",
        street: "Milana Kurepe 1",
        postalCode: "21400",
        phone: "065 959 5120",
        phoneE164: "+381659595120",
        lat: 45.2496264,
        lon: 19.3844141,
        placeId: "ChIJydLGVBR6W0cRPUuhzJ0efcA",
      },
    ],
    local:
      "U Bačkoj Palanci EXIT farmerke drži radnja Best fashion „Exit“ u ulici Milana Kurepe. Ko je iz Novog Sada ili okolnih mesta, a želi da proba pre kupovine, ovo mu je najbliža EXIT adresa.",
    near: ["sid", "novi-sad"],
  },
  {
    slug: "rozaje",
    name: "Rožaje",
    inName: "Rožajama",
    country: "ME",
    stores: [
      {
        name: "EXIT",
        street: "30. septembar",
        postalCode: "84310",
        phone: "+382 67 588 506",
        phoneE164: "+38267588506",
        lat: 42.8441841,
        lon: 20.1699346,
        placeId: "ChIJN2KRM_3nUhMRFvhbhSrnp7E",
      },
    ],
    local:
      "EXIT u Rožajama je u ulici 30. septembar. Rožaje su blizu Novog Pazara, gde EXIT farmerke šijemo, pa je ovo jedna od radnji najbližih našoj radionici.",
    near: ["bijelo-polje", "novi-pazar", "tutin"],
  },
  {
    slug: "bijelo-polje",
    name: "Bijelo Polje",
    inName: "Bijelom Polju",
    country: "ME",
    stores: [
      {
        name: "Butik „Exit“",
        street: "Ulica slobode",
        postalCode: "84000",
        lat: 43.0347565,
        lon: 19.747273,
        placeId: "ChIJAZ0BnlCjUhMRH7d1Qd12mGU",
      },
    ],
    local:
      "U Bijelom Polju butik „Exit“ je u Ulici slobode, kod hotela Rada. EXIT je u Bijelom Polju prisutan bar od 2015.",
    near: ["rozaje", "podgorica"],
  },
  {
    slug: "beograd",
    name: "Beograd",
    inName: "Beogradu",
    country: "RS",
    stores: [],
    local:
      "U centru Beograda EXIT trenutno nema radnju. Najbliža EXIT radnja je u Lazarevcu, a EXIT farmerke prodaju i butici u Vrčinu i Velikim Crljenima. Zato većina kupaca iz Beograda poručuje online: dostava je besplatna u sve opštine, od Zemuna do Mirijeva, a plaćate kad paket stigne.",
    near: ["lazarevac", "novi-sad"],
  },
  {
    slug: "novi-sad",
    name: "Novi Sad",
    inName: "Novom Sadu",
    country: "RS",
    stores: [],
    local:
      "U Novom Sadu EXIT nema svoju radnju, a najbliža adresa za probu je u Bačkoj Palanci. Iz Novog Sada se najčešće poručuje online, uz besplatnu dostavu i plaćanje pouzećem.",
    near: ["backa-palanka", "sid", "beograd"],
  },
  {
    slug: "novi-pazar",
    name: "Novi Pazar",
    inName: "Novom Pazaru",
    country: "RS",
    stores: [],
    local:
      "Novi Pazar je dom EXIT-a. Farmerke šijemo od 1991. u sopstvenoj radionici u ulici Save Kovačevića 31b, gde radi 35 ljudi i mesečno nastaje oko 5.000 komada. U radionicu možete da dođete uz prethodnu najavu i probate kompletnu kolekciju.",
    near: ["tutin", "sjenica", "rozaje"],
  },
  {
    slug: "kraljevo",
    name: "Kraljevo",
    inName: "Kraljevu",
    country: "RS",
    stores: [],
    local:
      "U Kraljevu EXIT trenutno nema radnju. Kupci iz Kraljeva poručuju online, a ko želi da proba celu kolekciju može da svrati u našu radionicu u Novom Pazaru, uz najavu.",
    near: ["novi-pazar", "beograd"],
  },
  {
    slug: "tutin",
    name: "Tutin",
    inName: "Tutinu",
    country: "RS",
    stores: [],
    local:
      "Tutin je u susedstvu Novog Pazara, gde EXIT farmerke šijemo od 1991. Kupci iz Tutina poručuju online uz besplatnu dostavu ili dolaze u radionicu u Novom Pazaru da probaju modele uživo.",
    near: ["novi-pazar", "sjenica", "rozaje"],
  },
  {
    slug: "sjenica",
    name: "Sjenica",
    inName: "Sjenici",
    country: "RS",
    stores: [],
    listedPartner: true,
    local:
      "U Sjenici EXIT farmerke prodaje butik iz našeg partnerskog spiska; adresu vam javljamo na Viber ili WhatsApp. Do EXIT radionice u Novom Pazaru je kratak put, pa farmerke možete da probate i tamo, uz najavu, ili da ih poručite online uz besplatnu dostavu.",
    near: ["novi-pazar", "tutin"],
  },
  {
    slug: "podgorica",
    name: "Podgorica",
    inName: "Podgorici",
    country: "ME",
    stores: [],
    listedPartner: true,
    local:
      "U Podgorici EXIT farmerke prodaje butik iz našeg partnerskog spiska; adresu vam javljamo na Viber ili WhatsApp. Najbliže EXIT radnje sa javnom adresom u Crnoj Gori su u Bijelom Polju i Rožajama.",
    near: ["bijelo-polje", "rozaje"],
  },
];

export const cityPath = (slug: string) => `/muske-farmerke-${slug}`;

export const findCity = (slug: string) => CITY_PAGES.find((c) => c.slug === slug);

export const mapsUrl = (store: CityStore, city: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${store.name}, ${store.street}, ${city}`,
  )}${store.placeId ? `&query_place_id=${store.placeId}` : ""}`;
