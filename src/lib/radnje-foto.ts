// Fotografije i snimci radnji za /radnja/<slug>, gradske stranice i sitemap.
// Vlasnik je 23. 12. 2026. potvrdio da su butici njegovi i tražio da se njihov sadržaj sa
// Instagrama i Google profila stavi na njihove stranice. Uzeto je samo ono što su radnje same
// objavile: nema fotografija koje su na Google dodali posetioci, lica kupaca, AI slika,
// plakata ni isteklih popusta. Kod Loznice je prva fotografija panorama složena iz njihovog snimka.

export type StorePhoto = {
  src: string;
  small: string;
  smallWidth: number;
  width: number;
  height: number;
  alt: string;
};

export type StoreMedia = {
  /** Prva je naslovna; ostale idu u galeriju. */
  photos: StorePhoto[];
  /** Fotografija za deljenje linka, 1200 × 630. */
  share: string;
  /** object-position naslovne kad se iseca (da se vidi natpis radnje). */
  focus?: string;
  video?: { src: string; width: number; height: number; seconds: number };
};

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
