// Gradske stranice „Muške farmerke <grad>“ (/muske-farmerke-<slug>), odobrio vlasnik 22. 12. 2026.
// Od 24. 12. 2026. govore samo o online kupovini u Srbiji: spisak butika i strane radnji vidi samo
// odobren biznis nalog (radnje.server.ts). Ovde i na javnim stranama ne upisujte ime, adresu ni
// telefon radnje, niti da u nekom gradu postoji partner.

export type CityPage = {
  slug: string;
  name: string;
  /** Lokativ: „u Leskovcu“. */
  inName: string;
  /** Pasus samo o tom gradu (ne ponavlja se na drugim stranicama). */
  local: string;
  /** Slugovi susednih gradskih stranica. */
  near: string[];
};

/** Broj gradova sa butikom, bez imena (test ga poredi sa serverskim spiskom). */
export const PLACE_COUNT = 58;

export const CITY_PAGES: CityPage[] = [
  {
    slug: "leskovac",
    name: "Leskovac",
    inName: "Leskovcu",
    local:
      "Leskovac je grad sa dugom tradicijom tekstila, pa se ovde dobro zna razlika između farmerki koje izdrže i onih koje posle nekoliko pranja izgube oblik. EXIT farmerke šijemo od 1991. u sopstvenoj radionici u Novom Pazaru. Dostava stiže i u Vučje, Grdelicu, Lebane i Bojnik.",
    near: ["vranje", "beograd", "novi-pazar"],
  },
  {
    slug: "loznica",
    name: "Loznica",
    inName: "Loznici",
    local:
      "Iz Loznice i okoline farmerke poručujete direktno od proizvođača. Paket ide iz Novog Pazara na vašu adresu, i u Mali Zvornik, Krupanj i sela oko Loznice, a plaćate kuriru.",
    near: ["sid", "beograd"],
  },
  {
    slug: "vranje",
    name: "Vranje",
    inName: "Vranju",
    local:
      "Do Vranja paket iz Novog Pazara stiže kurirskom službom, na kućnu adresu ili na posao. Isto važi za Vranjsku Banju, Bujanovac i Vladičin Han. Ako broj ne odgovara, zamenu dogovarate direktno sa nama.",
    near: ["leskovac"],
  },
  {
    slug: "sid",
    name: "Šid",
    inName: "Šidu",
    local:
      "Za kupce iz Šida i zapadnog Srema najjednostavnije je da farmerke stignu na adresu. Broj birate prema Levi's farmerkama koje već nosite ili kroz naš savetnik za visinu i težinu.",
    near: ["backa-palanka", "loznica"],
  },
  {
    slug: "backa-palanka",
    name: "Bačka Palanka",
    inName: "Bačkoj Palanci",
    local:
      "U Bačku Palanku, Čelarevo, Gajdobru i okolna mesta EXIT farmerke stižu kurirom, bez troška dostave. Paket probate kod kuće, a broj možete da zamenite.",
    near: ["sid", "novi-sad"],
  },
  {
    slug: "beograd",
    name: "Beograd",
    inName: "Beogradu",
    local:
      "Većina kupaca iz Beograda poručuje online: dostava je besplatna u sve opštine, od Zemuna do Mirijeva, a plaćate kad paket stigne. Ne morate da obilazite radnje da biste našli svoj broj: uporedite ga sa Levi's farmerkama koje nosite.",
    near: ["novi-sad", "loznica"],
  },
  {
    slug: "novi-sad",
    name: "Novi Sad",
    inName: "Novom Sadu",
    local:
      "Iz Novog Sada, Petrovaradina i Futoga farmerke poručujete online, uz besplatnu dostavu i plaćanje pouzećem. Probate ih kod kuće, u obući koju stvarno nosite.",
    near: ["backa-palanka", "sid", "beograd"],
  },
  {
    slug: "novi-pazar",
    name: "Novi Pazar",
    inName: "Novom Pazaru",
    local:
      "Novi Pazar je dom EXIT-a. Farmerke šijemo od 1991. u sopstvenoj radionici u ulici Save Kovačevića 31b, gde radi 35 ljudi i mesečno nastaje oko 5.000 komada. U radionicu možete da dođete uz prethodnu najavu i probate kompletnu kolekciju.",
    near: ["tutin", "sjenica", "kraljevo"],
  },
  {
    slug: "kraljevo",
    name: "Kraljevo",
    inName: "Kraljevu",
    local:
      "Kupci iz Kraljeva poručuju online, a ko želi da proba celu kolekciju može da svrati u našu radionicu u Novom Pazaru, uz najavu.",
    near: ["novi-pazar", "beograd"],
  },
  {
    slug: "tutin",
    name: "Tutin",
    inName: "Tutinu",
    local:
      "Tutin je u susedstvu Novog Pazara, gde EXIT farmerke šijemo od 1991. Kupci iz Tutina poručuju online uz besplatnu dostavu ili dolaze u radionicu u Novom Pazaru da probaju modele uživo.",
    near: ["novi-pazar", "sjenica", "kraljevo"],
  },
  {
    slug: "sjenica",
    name: "Sjenica",
    inName: "Sjenici",
    local:
      "Do EXIT radionice u Novom Pazaru je iz Sjenice kratak put, pa farmerke možete da probate tamo, uz najavu, ili da ih poručite online uz besplatnu dostavu.",
    near: ["novi-pazar", "tutin"],
  },
];

export const cityPath = (slug: string) => `/muske-farmerke-${slug}`;

/** Ugašene gradske stranice (bez online dostave ili skinute sa spiska): vode na /prodajna-mesta. */
export const REMOVED_CITY_SLUGS = [
  "lazarevac",
  "rozaje",
  "zvornik",
  "bijeljina",
  "posusje",
  "doboj",
  "bijelo-polje",
  "podgorica",
];

export const findCity = (slug: string) => CITY_PAGES.find((c) => c.slug === slug);
