import { fitGuidance } from "@/lib/fit-guidance";
import { PRICE_LIST_TEXT, SIZE_EXCHANGE_TEXT } from "@/lib/brand";

/** Dovoljno polja da se odluči kojoj stranici kroja model pripada (i u mapi sajta). */
export type LandingProduct = {
  fit?: string | null;
  category?: string | null;
  color?: string | null;
  description?: string | null;
};

export type LandingPage = {
  path: string;
  label: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  match: (p: LandingProduct) => boolean;
  /** Kroj iz kataloga, samo na stranicama jednog kroja. */
  fit?: string;
  /** Redosled krojeva u listi; bez ovoga važi redosled kataloga. */
  fitOrder?: readonly string[];
  sections: { h: string; p: string }[];
  faq: { q: string; a: string }[];
};

const fitIs = (...f: string[]) => (p: LandingProduct) => f.includes(String(p.fit ?? ""));
const catIs = (c: string) => (p: LandingProduct) => String(p.category ?? "").toLowerCase() === c;

/**
 * Stranica kroja bez ijednog modela u prodaji je za pretraživače prazna stranica („soft 404“):
 * tada je `noindex`, nema je u mapi sajta i ne linkuje se sa drugih stranica kroja.
 * Kad katalog ne odgovara (`down`), ne znamo da li je prazna, pa se ništa ne krije.
 */
export const landingHasModels = (page: LandingPage, products: readonly LandingProduct[]) =>
  products.some(page.match);

const isJeans = catIs("jeans");
const colorIs = (c: string) => (p: LandingProduct) => isJeans(p) && String(p.color ?? "").trim().toLowerCase() === c;

/**
 * Oštećenja se čitaju iz opisa modela („oštećenja“, „pocepana“, „pohabani“). Izraz „bez cepanja“
 * ne smeta. Model bez opisa ne ulazi na stranicu „bez cepanja“, jer za njega ne znamo.
 */
const DAMAGE = /oštećen|ostecen|pocepan|iscepan|poderan|pohaban|destroy/i;
const isClean = (p: LandingProduct) => isJeans(p) && !!p.description?.trim() && !DAMAGE.test(p.description);

/** Udobniji krojevi prvi (vlasnik: ne guramo uske krojeve). */
const COMFORT_FIRST = ["Regular Slim", "Relaxed", "Bootcut", "Cropped", "Slim"] as const;

export const landingItems = <T extends LandingProduct>(page: LandingPage, products: readonly T[]): T[] => {
  const items = products.filter(page.match);
  const order = page.fitOrder;
  if (!order) return items;
  const rank = (p: T) => {
    const i = order.indexOf(String(p.fit ?? ""));
    return i < 0 ? order.length : i;
  };
  return items.sort((a, b) => rank(a) - rank(b));
};

const COMMON_FAQ = [
  { q: "Šta ako veličina ne odgovara?", a: SIZE_EXCHANGE_TEXT },
  { q: "Koliko košta i kako se plaća?", a: `${PRICE_LIST_TEXT} Plaćaš pouzećem, kuriru kad paket stigne, bez kartice i bez avansa.` },
  { q: "Koliko košta dostava i kada stiže?", a: "Dostava je besplatna na sve porudžbine po celoj Srbiji. Porudžbinu šaljemo u roku od 1–2 radna dana." },
  { q: "Koje veličine postoje?", a: "Šijemo veličine 31, 32, 33, 34, 36, 38 i 40. Ako nisi siguran za broj, javi nam se pre porudžbine." },
];

const FABRIC = { h: "Od čega su", p: "Najveći broj naših modela šijemo od teksasa sa 98% pamuka i 2% elastina, prosečne težine oko 12 oz. Pamuk daje čvrst, pravi denim osećaj, a malo elastina daje udobnost pri sedenju i hodu. Tačan sastav svakog modela piše na njegovoj strani." };
const MADE = { h: "Ko ih šije", p: "EXIT je domaći proizvođač denima. Krojimo i šijemo u vlastitoj radionici u Srbiji, pa kroj i veličine ostaju isti od serije do serije." };

/** Reči kojima ljudi traže kroj u pretrazi, umesto internog naziva kroja. */
const FIT_TEXTS: Partial<Record<string, Partial<LandingPage>>> = {
  Slim: {
    title: "Muške slim fit farmerke — kroj i veličine | EXIT Denim",
    h1: "Slim fit farmerke",
    description: "Muške slim fit farmerke uz liniju noge, 98% pamuk i 2% elastin. Od 5.990 din, plaćanje pouzećem. Imaš jače butine? Uporedi ih sa regular slim krojem.",
    sections: [
      { h: "Kome odgovara ovaj kroj", p: fitGuidance("Slim") ?? "" },
      { h: "Slim nije skinny", p: "Slim prati liniju noge, ali ne sme da steže kao helanke. Kad sedneš, tkanina treba da popusti, a ne da te seče u preponi ili ispod kolena. Ako vidiš vodoravne nabore preko butine, uzmi Regular Slim." },
      { h: "Slim ili Regular Slim", p: "Razlika je u butini i sedištu: Regular Slim tu ima više mesta, a dno je slično. Mršaviji i niži tip građe lepo nosi Slim. Ko trenira noge ili puno vozi, obično je zadovoljniji u Regular Slim kroju." },
      FABRIC,
      MADE,
    ],
  },
  Relaxed: {
    title: "Muške regular fit farmerke ravnog kroja | EXIT Denim",
    h1: "Regular fit farmerke ravnog kroja",
    description: "Muške regular fit farmerke ravnog kroja: mesta u butini i nogavica koja se ne sužava. Od 5.990 din, plaćanje pouzećem i besplatna dostava po Srbiji.",
    intro: "Klasičan kroj sa ravnom nogavicom od kolena do dna i dovoljno mesta u butini. U našem katalogu ga vodimo kao Relaxed.",
  },
  Bootcut: {
    title: "Bootcut muške farmerke — kroj i veličine | EXIT Denim",
    h1: "Bootcut muške farmerke",
  },
  Cropped: {
    title: "Farmerke za niže muškarce, cropped kroj | EXIT Denim",
    h1: "Cropped farmerke za niže muškarce",
    description: "Muške farmerke za niže muškarce: cropped kroj ima kraću nogavicu, pa se manje gužva na patici. Od 5.990 din, plaćanje pouzećem, dostava po Srbiji besplatna.",
    intro: "Kad su ti sve farmerke predugačke, kreni od kroja koji je kraći u startu. Cropped ima skraćenu nogavicu, a naš savetnik ga prvi predlaže ispod 185 cm.",
    faq: [
      { q: "Koji kroj je najbolji za niže muškarce?", a: "Onaj koji se ne gužva na patici. Zato prvo pogledaj Cropped. Koliko će ti se videti članak zavisi od visine i dužine nogu, pa pogledaj fotografije i dužinu nogavice gde je upisana. Ako imaš jače butine, uporedi i Regular Slim." },
      ...COMMON_FAQ,
    ],
  },
};

export const LANDING_PAGES: LandingPage[] = [
  {
    path: "/jeans", label: "Muške farmerke",
    title: "Muške farmerke online — slim, regular i široke | EXIT Denim",
    description: "Muške farmerke od teksasa sa 98% pamuka, u slim, regular slim, relaxed, bootcut i cropped kroju. Od 5.990 din, plaćanje pouzećem i besplatna dostava po Srbiji.",
    h1: "Muške farmerke",
    intro: "Muške farmerke (ili farmerice, kako ih zove pola Srbije) iz naše radionice u Novom Pazaru. Naruči online, a platiš kuriru kad stignu.",
    match: catIs("jeans"),
    sections: [
      { h: "Kako da izabereš kroj farmerki", p: "Slim je uzak celom dužinom i ide uz telo. Regular Slim ima malo više mesta u butini, a sužava se ka dnu. Relaxed je širok i opušten. Bootcut se blago širi od kolena, a Flare je uzak u kolenu i najširi na dnu. Cropped ima skraćenu nogavicu." },
      { h: "Muške farmerke sa elastinom", p: "Sve naše farmerke imaju 98% pamuka i 2% elastina. Pamuk daje čvrst, pravi teksas, a elastin da tkanina popusti kad sedneš, čučneš ili voziš. Čisto pamučne farmerke su kruće, a one sa mnogo elastina liče na helanke. Tačan sastav piše na strani svakog modela." },
      MADE,
    ],
    faq: COMMON_FAQ,
  },
  {
    path: "/chino", label: "Chino pantalone",
    title: "Muške chino pantalone za posao i svaki dan | EXIT Denim",
    description: "Muške chino pantalone urednog izgleda, za posao, izlazak i vikend. Domaća proizvodnja, 5.990 din, plaćanje pouzećem i besplatna dostava po Srbiji.",
    h1: "Muške chino pantalone",
    intro: "Chino je mirnija alternativa farmerkama: uredan izgled za posao, a udobnost za ceo dan.",
    match: catIs("chino"),
    sections: [
      { h: "Kada nositi chino", p: "Chino ide uz košulju i sako za posao, ali i uz majicu i patike vikendom. Ako ti farmerke deluju previše ležerno, a odelo previše formalno, chino je sredina." },
      { h: "Bež ili teget", p: "Teget je bliži poslovnim pantalonama i lakše sakrije tragove dana. Bež je svetliji i opušteniji, najlepši uz belu ili teget majicu i braon cipele. Ako uzimaš prvi par za posao, kreni od teget." },
      { h: "Chino ili farmerke", p: "Naš chino je od tkanine sa 97% pamuka i 3% elastina, težine 9 oz, pa je lakši od teksasa od oko 12 oz. Farmerke su čvršće i duže čuvaju oblik, chino je prozračniji i uredniji." },
      MADE,
    ],
    faq: COMMON_FAQ,
  },
  {
    path: "/cargo", label: "Cargo pantalone",
    title: "Muške cargo pantalone (džeparke) | EXIT Denim",
    description: "Muške cargo pantalone (kargo, džeparke) od 100% pamuka, sa bočnim džepovima i gumicom na dnu. 7.500 din, plaćanje pouzećem, besplatna dostava po Srbiji.",
    h1: "Muške cargo pantalone",
    intro: "Džeparke od 100% pamuka: bočni džepovi sa preklopom, gumica na dnu nogavice i tri mirne boje.",
    match: (p) => catIs("cargo")(p) || fitIs("Cargo")(p),
    sections: [
      { h: "Zašto cargo", p: "Bočni džepovi nose telefon, ključeve i novčanik bez torbe. Kroj je širi i opušteniji od klasičnih farmerki, pa ide uz streetwear stil i veće patike." },
      { h: "Maslinasta, crna ili peščana", p: "Crna je najmirnija i ide uz sve tamno. Maslinasta je klasična boja za džeparke i lako se slaže sa belom, bež i crnom. Peščana je najsvetlija i najbolja za proleće i jesen." },
      { h: "Kako da pogodiš broj", p: "Cargo je od čistog pamuka, bez elastina, pa se ne rasteže kao farmerke. Ako si između dva broja, uzmi veći. Gumica na dnu drži nogavicu iznad patike." },
      MADE,
    ],
    faq: COMMON_FAQ,
  },
  {
    path: "/wide-flare", label: "Široke farmerke",
    title: "Široke muške farmerke — relaxed i bootcut | EXIT Denim",
    description: "Široke muške farmerke u relaxed i bootcut kroju, od teksasa sa 98% pamuka. Od 5.990 din, plaćanje pouzećem i besplatna dostava po Srbiji.",
    h1: "Široke muške farmerke",
    intro: "Relaxed i Bootcut: dva načina da nogavica bude šira.",
    match: fitIs("Relaxed", "Bootcut", "Flare"),
    sections: [
      { h: "Razlika između relaxed, bootcut i flare", p: "Relaxed je širok od butine do dna. Bootcut je kao regular do kolena, pa se blago širi. Flare je uzak u kolenu i jako širok na dnu." },
      FABRIC,
    ],
    faq: COMMON_FAQ,
  },
  {
    path: "/crne-farmerke", label: "Crne farmerke",
    title: "Crne muške farmerke — regular slim, ravne i slim | EXIT Denim",
    description: "Crne muške farmerke od teksasa sa 98% pamuka: regular slim, ravna nogavica, slim i cropped. Od 5.990 din, plaćanje pouzećem, besplatna dostava po Srbiji.",
    h1: "Crne muške farmerke",
    intro: "Jedan par koji ide uz sve: majicu i patike preko dana, košulju i čizme uveče.",
    match: colorIs("crna"), fitOrder: COMFORT_FIRST,
    sections: [
      { h: "Koju crnu da izabereš", p: "Crna nije ista na svakom modelu. Neki su blago isprani do ugljenastog tona, sa svetlijim prelazima na butinama i kolenima, a neki su mirniji. Za posao i izlazak uzmi mirniju crnu, za svaki dan ispranu. Nijansa svakog modela je opisana na njegovoj strani." },
      { h: "Kako da crna duže ostane crna", p: "Peri ih izvrnute, na 30 °C, sa tamnim stvarima, i ne suši ih na jakom suncu. Peri ih kad zatreba, ne posle svakog nošenja: svako pranje odnese malo boje." },
      { h: "Koji kroj u crnoj", p: "Regular Slim ima mesta u butini i uredno se sužava ka dnu. Ravna nogavica je najkomotnija. Slim ide uz telo, pa ga preskoči ako imaš jače butine." },
      MADE,
    ],
    faq: [
      { q: "Da li se crne farmerke nose uz odelo ili košulju?", a: "Uz košulju i sako da, naročito tamnija crna bez jakih posvetljenja. Za svečano odelo ipak uzmi pantalone od štofa." },
      { q: "Da li crne farmerke puštaju boju?", a: "Tamni teksas može da pusti boju na prvim pranjima. Zato ga prva dva, tri puta peri odvojeno od svetlih stvari." },
      ...COMMON_FAQ,
    ],
  },
  {
    path: "/tamnoplave-farmerke", label: "Tamnoplave farmerke",
    title: "Tamnoplave muške farmerke, od 5.990 din | EXIT Denim",
    description: "Tamnoplave muške farmerke za posao i svaki dan: regular slim, ravna nogavica, bootcut i slim. 98% pamuk, plaćanje pouzećem, besplatna dostava po Srbiji.",
    h1: "Tamnoplave muške farmerke",
    intro: "Boja zbog koje farmerke mogu i na posao. Uredna, tamna i laka za kombinovanje.",
    match: colorIs("tamno plava"), fitOrder: COMFORT_FIRST,
    sections: [
      { h: "Zašto tamnoplava", p: "Tamnoplavi teksas izgleda urednije od svetlog, pa prolazi uz košulju, polo majicu i cipele, a ostaje opušten uz duks i patike. Ako kupuješ samo jedan par, ovo je najsigurniji izbor." },
      { h: "Ujednačena ili isprana", p: "Ujednačena tamnoplava je najčistija i najbliža poslovnom izgledu. Modeli sa posvetljenjima na butinama su ležerniji. Kod svakog modela piše kakvo je pranje i da li ima oštećenja." },
      { h: "Uz šta ide", p: "Bela ili siva majica, svetla košulja, bež ili maslinasta jakna. Braon cipele i kaiš uz tamnoplavu stoje bolje nego uz crnu." },
      MADE,
    ],
    faq: [
      { q: "Da li su tamnoplave farmerke za posao?", a: "Gde nije obavezno odelo, jesu. Uzmi ujednačenu nijansu bez oštećenja i obuj cipele ili čiste jednobojne patike." },
      ...COMMON_FAQ,
    ],
  },
  {
    path: "/farmerke-za-jace-butine", label: "Za jače butine",
    title: "Farmerke za muškarce sa jačim butinama | EXIT Denim",
    description: "Muške farmerke koje imaju mesta u butini: regular slim, ravna nogavica i bootcut, sa 2% elastina. Od 5.990 din, plaćanje pouzećem, zamena veličine 7 dana.",
    h1: "Farmerke za jače butine",
    intro: "Ako te farmerke stežu u butini, a zjape u struku, problem je kroj, ne ti. Ovde su samo krojevi koji ostavljaju mesta.",
    match: (p) => isJeans(p) && fitIs("Regular Slim", "Relaxed", "Bootcut")(p), fitOrder: COMFORT_FIRST,
    sections: [
      { h: "Koji kroj za jače butine", p: "Regular Slim ima više mesta u butini od slim kroja, a sužava se ka dnu, pa izgleda uredno. Ravna nogavica (Relaxed) je najkomotnija i ne sužava se. Bootcut se širi od kolena, pa butina i dno nogavice deluju ujednačeno. Slim namerno nije na ovoj strani." },
      { h: "Test čučnja", p: "Kad ih probaš, čučni i sedi kao u kolima. Ako te seku u preponi ili se tkanina zateže u vodoravne nabore preko butine, kroj je preuzak. Ako klize sa struka, uzmi manji broj u komotnijem kroju, a ne veći broj u uskom." },
      { h: "Zašto pucaju između nogu", p: "Butine se pri hodu taru i vremenom istanje tkaninu, najbrže kad je zategnuta. Više mesta u butini i čvršći teksas usporavaju to habanje. Nijedne farmerke nisu večne, ali preuske prve stradaju." },
      MADE,
    ],
    faq: [
      { q: "Da uzmem veći broj ako me stežu u butini?", a: "Prvo promeni kroj. Veći broj daje mesta u butini, ali i u struku, pa farmerke padaju. Regular Slim ili ravna nogavica u tvom broju obično reše stvar." },
      { q: "Kako da znam svoj broj?", a: "Na strani „Pronađi svoj kroj“ upiši visinu i težinu i označi da imaš jače butine. Dobićeš broj i krojeve za tu građu." },
      ...COMMON_FAQ,
    ],
  },
  {
    path: "/farmerke-za-visoke-muskarce", label: "Za visoke muškarce",
    title: "Muške farmerke za visoke muškarce | EXIT Denim",
    description: "Muške farmerke za visoke: koji kroj izabrati i kako proveriti dužinu nogavice pre kupovine. Model na slikama ima 195 cm. Plaćanje pouzećem, dostava besplatna.",
    h1: "Farmerke za visoke muškarce",
    intro: "Model na našim fotografijama visok je 195 cm. Na slikama vidiš kako farmerke padaju na visokom čoveku, a ne na proseku.",
    match: (p) => isJeans(p) && !fitIs("Cropped")(p), fitOrder: ["Relaxed", "Bootcut", "Regular Slim", "Slim"],
    sections: [
      { h: "Koji kroj za visoke", p: "Ravna nogavica i Bootcut lepo padaju na dužoj nozi. Regular Slim je dobar ako si visok i vitak, a ne voliš široko. Cropped je skraćen, pa ga na ovoj strani nema. Naš savetnik za visinu od 190 cm naviše uzima u obzir sve krojeve." },
      { h: "Kako da proveriš dužinu", p: "Izmeri farmerke koje ti najbolje stoje: po unutrašnjem šavu, od međunožja do dna nogavice. Na modelima gde je dužina upisana, uporedi je sa tom merom ispod izbora broja. Gde nije upisana, pitaj nas pre porudžbine." },
      { h: "Struk i dužina nisu isto", p: "Veći broj daje širi struk, a ne sigurno i dužu nogavicu onoliko koliko ti treba. Zato biraj broj po struku, a dužinu proveri posebno." },
      MADE,
    ],
    faq: [
      { q: "Visok sam preko 190 cm. Da li će mi nogavica biti dovoljno duga?", a: "Zavisi od dužine tvojih nogu i modela, pa to ne obećavamo naslepo. Izmeri svoje farmerke po unutrašnjem šavu i uporedi, ili nam pošalji meru pre porudžbine." },
      ...COMMON_FAQ,
    ],
  },
  {
    path: "/farmerke-bez-cepanja", label: "Bez cepanja",
    title: "Muške farmerke bez cepanja, čiste i jednostavne | EXIT Denim",
    description: "Muške farmerke bez cepanja, rupa i zakrpa: crne, sive i plave, u komotnijim i užim krojevima. Od 5.990 din, plaćanje pouzećem, besplatna dostava po Srbiji.",
    h1: "Muške farmerke bez cepanja",
    intro: "Bez rupa, zakrpa i cirkusa po nogavicama. Samo dobar teksas i kroj.",
    match: isClean, fitOrder: COMFORT_FIRST,
    sections: [
      { h: "Šta ovde nećeš naći", p: "Na ovoj strani su samo modeli bez oštećenja na tkanini. Imamo i nekoliko modela sa sitnim oštećenjima, ali su izdvojeni i to jasno piše u njihovom opisu." },
      { h: "Zašto čiste farmerke", p: "Mogu na posao, na slavu i na kafu, i ne izlaze iz mode za godinu dana. Teksas bez rupa se i duže nosi, jer se poderotina pri pranju i nošenju širi." },
      { h: "Laser umesto grebanja", p: "U radionici u Novom Pazaru teksas obrađujemo laserom, pa posvetljenja mogu da budu mirna i precizna. Ako ne želiš ni njih, biraj modele sa ujednačenom bojom." },
      MADE,
    ],
    faq: [
      { q: "Imaju li ovi modeli posvetljenja?", a: "Neki imaju blaga posvetljenja od pranja i lasera, neki su skoro jednobojni. Pogledaj fotografije i opis modela." },
      ...COMMON_FAQ,
    ],
  },
  {
    path: "/pazarske-farmerke", label: "Pazarske farmerke",
    title: "Pazarske farmerke direktno iz radionice | EXIT Denim",
    description: "Pazarske farmerke za muškarce iz radionice EXIT u Novom Pazaru, gde šijemo od 1991. Naruči online od 5.990 din, plati pouzećem, dostava po Srbiji je besplatna.",
    h1: "Pazarske farmerke",
    intro: "Prave pazarske, pod svojim imenom. EXIT muške farmerke šiju se u Novom Pazaru od 1991.",
    match: isJeans, fitOrder: COMFORT_FIRST,
    sections: [
      { h: "Šta znači pazarske", p: "Novi Pazar je grad teksasa: ovde se farmerke kroje i šiju decenijama. Pod tim imenom se prodaje svašta, od odličnih farmerki do kopija poznatih marki. Zato gledaj ko ih je sašio i da li stoji iza njih imenom i adresom." },
      { h: "Ko stoji iza ovih", p: "TRI-B DOO, Save Kovačevića 31b, Novi Pazar. U radionici radi 35 ljudi i mesečno nastane oko 5.000 komada. Radimo sa laserskom obradom španske firme Jeanologia. Možeš da dođeš i probaš, uz najavu." },
      { h: "Kako da prepoznaš dobre", p: "Pogledaj sastav (naše su 98% pamuk, 2% elastin), pipni debljinu teksasa, izvrni ih i proveri šavove u međunožju i na džepovima. I proveri možeš li da zameniš broj ako ne odgovara." },
      { h: "Brojevi bez lutrije", p: "Naši brojevi prate Levi's broj struka. Ako kod Levi's-a nosiš 34, uzmi 34. Ako ne pogodiš, zamena veličine je besplatna 7 dana." },
    ],
    faq: [
      { q: "Da li su EXIT farmerke kopija neke marke?", a: "Nisu. EXIT je domaća marka sa svojim krojevima, etiketom i radionicom u Novom Pazaru." },
      ...COMMON_FAQ,
    ],
  },
  ...([
    ["slim", "Slim", "Slim farmerke su uske celom dužinom nogavice i prate liniju noge. Najbolje stoje uz patike ili čizme i daju čist, moderan izgled."],
    ["regular-slim", "Regular Slim", "Regular Slim ima malo više mesta u butini od slim kroja, a nogavica se sužava ka dnu. Udoban kroj za svaki dan."],
    ["relaxed", "Relaxed", "Relaxed farmerke su široke i opuštene od butine do dna. Udobne za ceo dan i idu uz streetwear stil."],
    ["bootcut", "Bootcut", "Bootcut farmerke su kao regular do kolena, a od kolena se blago šire. Lepo padaju preko čizama i većih patika."],
    ["flare", "Flare", "Flare farmerke su uske u kolenu i jako široke na dnu. Upečatljiv kroj koji se vratio u modu."],
    ["cropped", "Cropped", "Cropped farmerke imaju skraćenu nogavicu, iznad članka. Pokazuju patike i čarape i deluju lagano."],
  ] as const).map(([slug, fit, text]): LandingPage => ({
    path: `/${slug}-farmerke`, label: `${fit} farmerke`,
    title: `Muške ${fit} farmerke — kroj i veličine | EXIT Denim`,
    description: `${text.split(". ")[0]}. Teksas sa 98% pamuka, od 5.990 din, plaćanje pouzećem i besplatna dostava po Srbiji.`.slice(0, 160),
    h1: `${fit} farmerke`,
    intro: text,
    // Samo farmerke: i chino ima Slim kroj, ali ne spada na stranu farmerki.
    match: (p) => isJeans(p) && fitIs(fit)(p),
    fit,
    sections: [{ h: "Kome odgovara ovaj kroj", p: fitGuidance(fit) ?? text }, FABRIC, MADE],
    faq: COMMON_FAQ,
    ...FIT_TEXTS[fit],
  })),
];

export const landingByPath = (path: string) => {
  const page = LANDING_PAGES.find((l) => l.path === path);
  if (!page) throw new Error(`Unknown public category: ${path}`);
  return page;
};
