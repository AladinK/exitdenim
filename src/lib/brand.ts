// Public, confirmed identity only. Brand founding is not legal incorporation.
export const BRAND = {
  name: "EXIT Denim",
  legalName: "TRI-B DOO",
  url: "https://www.exit.fashion",
  phone: "+381653716716",
  phoneLabel: "+381 65 371 6716",
  whatsapp: "https://wa.me/381653716716",
  instagram: "https://instagram.com/exit.denim",
  email: "office@bennelijeans.com",
  taxId: "101792816",
  registrationId: "07717741",
  foundedYear: 1991,
  streetAddress: "Save Kovačevića 31b",
  city: "Novi Pazar",
} as const;

export const MANUFACTURING = {
  averageMonthlyJeans: 5000,
  employees: 35,
  exportMarkets: ["Sve zemlje Evropske unije", "Zemlje bivše Jugoslavije"],
} as const;
export const BRAND_HISTORY_TEXT = `EXIT Denim je srpski brend farmerki osnovan ${BRAND.foundedYear}. godine u Novom Pazaru. Proizvodnja je na adresi ${BRAND.streetAddress}, ${BRAND.city}. Firma TRI-B DOO zapošljava ${MANUFACTURING.employees} radnika i u proseku proizvodi oko 5.000 komada jeansa mesečno.`;
export const EXPORT_TEXT =
  "Izvoz je prvenstveno usmeren ka svim zemljama Evropske unije i zemljama bivše Jugoslavije. Uslovi proizvodnje, količine i rokovi za poslovne kupce dogovaraju se pojedinačno.";

export const SIZE_EXCHANGE = { days: 7, customerCost: 0 } as const;
export const SIZE_EXCHANGE_TEXT = `Zamena veličine je moguća u roku od ${SIZE_EXCHANGE.days} dana; troškove zamene snosi EXIT. Javite nam se na ${BRAND.phoneLabel} ili ${BRAND.email} radi dogovora. Ova pogodnost ne ograničava zakonska prava potrošača.`;

/**
 * Cene u odgovorima na česta pitanja (kategorije, vodič, /faq; isto piše u public/llms.txt).
 * Jedna rečenica svuda, da pretraživači i AI ne citiraju različite cene: 5.990 je najniža
 * dozvoljena cena (MIN_PRICE), 6.990 imaju modeli sa cepanjem ili pohabanom obradom
 * (E-3014, E-3016, E-3017, E-3018, E-5012 na dan 16. 12. 2026), cargo džeparke 7.500.
 */
export const PRICE_LIST_TEXT =
  "Većina farmerki i chino pantalona košta 5.990 din, pojedini modeli sa cepanjem ili pohabanom obradom 6.990 din, a cargo džeparke 7.500 din. Tačna cena piše uz svaki model.";

/**
 * Zakonski odustanak kako ga navode Uslovi kupovine (tačka 7, /uslovi-kupovine#odustanak):
 * 14 dana od prijema, roba se šalje nazad na adresu prodavca, direktne troškove vraćanja
 * snosi kupac (izbor vlasnika), novac se vraća u celosti. Samo prepis tih uslova za
 * pretraživače; ne dodaje nove uslove.
 */
export const WITHDRAWAL = { days: 14 } as const;
export const returnPolicySchema = {
  "@type": "MerchantReturnPolicy",
  applicableCountry: "RS",
  returnPolicyCountry: "RS",
  returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
  merchantReturnDays: WITHDRAWAL.days,
  returnMethod: "https://schema.org/ReturnByMail",
  returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
  refundType: "https://schema.org/FullRefund",
  merchantReturnLink: `${BRAND.url}/uslovi-kupovine#odustanak`,
} as const;

export const organizationSchema = {
  "@context": "https://schema.org",
  "@type": ["Organization", "OnlineStore"],
  "@id": `${BRAND.url}/#organization`,
  name: BRAND.name,
  legalName: BRAND.legalName,
  url: `${BRAND.url}/`,
  telephone: BRAND.phone,
  email: BRAND.email,
  taxID: BRAND.taxId,
  identifier: { "@type": "PropertyValue", propertyID: "Matični broj", value: BRAND.registrationId },
  description: `${BRAND_HISTORY_TEXT} ${EXPORT_TEXT} U proizvodnji koristi Jeanologia lasersku tehnologiju.`,
  // Razlikuje brend od drugih „EXIT“ rezultata u pretrazi. Bez foundingDate: 1991. je godina brenda,
  // a ne osnivanja firme TRI-B DOO (vidi brand.test.ts).
  disambiguatingDescription:
    "Srpski brend muških farmerki, chino i cargo pantalona iz Novog Pazara.",
  logo: { "@type": "ImageObject", url: `${BRAND.url}/media/exit-logo.png` },
  numberOfEmployees: { "@type": "QuantitativeValue", value: MANUFACTURING.employees },
  hasOfferCatalog: {
    "@type": "OfferCatalog",
    name: "Muška odeća EXIT Denim",
    itemListElement: [
      { "@type": "OfferCatalog", name: "Muške farmerke", url: `${BRAND.url}/jeans` },
      { "@type": "OfferCatalog", name: "Chino pantalone", url: `${BRAND.url}/chino` },
      { "@type": "OfferCatalog", name: "Cargo pantalone (džeparke)", url: `${BRAND.url}/cargo` },
    ],
  },
  address: {
    "@type": "PostalAddress",
    streetAddress: BRAND.streetAddress,
    addressLocality: BRAND.city,
    addressCountry: "RS",
  },
  areaServed: { "@type": "Country", name: "Srbija" },
  sameAs: [BRAND.instagram],
  subjectOf: { "@type": "WebPage", url: `${BRAND.url}/media-kit`, name: "EXIT Denim media kit" },
  knowsAbout: [
    "muške farmerke",
    "chino pantalone",
    "cargo pantalone",
    "private label proizvodnja denima",
    "laserska obrada denima",
  ],
  contactPoint: {
    "@type": "ContactPoint",
    telephone: BRAND.phone,
    contactType: "customer service",
    availableLanguage: ["sr"],
  },
  paymentAccepted: "Plaćanje pouzećem",
  currenciesAccepted: "RSD",
  hasMerchantReturnPolicy: returnPolicySchema,
};
