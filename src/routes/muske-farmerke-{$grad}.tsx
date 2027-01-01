import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { Layout } from "@/components/Layout";
import { BRAND, PRICE_LIST_TEXT, SIZE_EXCHANGE } from "@/lib/brand";
import { bundleSentence } from "@/lib/bundle-pricing";
import {
  COUNTRY_NAME,
  cityPath,
  findCity,
  REMOVED_CITY_SLUGS,
  mapsUrl,
  type CityPage,
  type CityStore,
} from "@/lib/gradovi";
import { KM_RATE_DATE, km, useRememberKm } from "@/lib/km";
import { storeMedia } from "@/lib/radnje-foto";

// Gradske stranice „Muške farmerke <grad>“. Podaci i pravila su u src/lib/gradovi.ts.

const storeLine = (s: CityStore) => `${s.name}, ${s.street}`;

function joinStores(stores: CityStore[]) {
  if (stores.length === 1) return `radnji ${storeLine(stores[0])}`;
  const lines = stores.map(storeLine);
  return `${stores.length === 2 ? "dve" : stores.length} EXIT radnje: ${lines.slice(0, -1).join("; ")} i ${lines[lines.length - 1]}`;
}

function titleFor(c: CityPage) {
  if (c.slug === "novi-pazar") return "Pazarske farmerke: muške farmerke Novi Pazar | EXIT";
  // Kupci ovde kucaju „exit loznica“, „exit backa palanka“ (Search Console), pa ime radnje ide prvo.
  if (c.stores.length > 1) return `EXIT ${c.name}: ${c.stores.length} radnje, muške farmerke`;
  if (c.stores.length === 1) return `EXIT ${c.name}, ${c.stores[0].street} | Muške farmerke`;
  if (c.country === "RS") return `Muške farmerke ${c.name} | EXIT, besplatna dostava`;
  return `Muške farmerke ${c.name} | EXIT Denim`;
}

function descriptionFor(c: CityPage) {
  if (c.slug === "novi-pazar")
    return "Pazarske muške farmerke pravo iz EXIT radionice, Save Kovačevića 31b, od 1991. Veličine 31–40, proba uz najavu ili online uz plaćanje pouzećem.";
  if (c.stores.length)
    return `Muške farmerke u ${c.inName}: ${c.stores.map(storeLine).join(" i ")}. EXIT farmerke iz Novog Pazara, veličine 31–40.`;
  if (c.country === "RS")
    return `EXIT muške farmerke za ${c.name}: veličine 31–40, poručite online, besplatna dostava i plaćanje pouzećem. Domaća izrada iz Novog Pazara od 1991.`;
  return `EXIT muške farmerke u ${c.inName}: butik sa spiska prodajnih mesta, adresu javljamo na Viber ili WhatsApp. Domaća izrada iz Novog Pazara.`;
}

function introFor(c: CityPage) {
  if (c.slug === "novi-pazar")
    return `EXIT muške farmerke šijemo u Novom Pazaru, u radionici u ulici ${BRAND.streetAddress}. Tu možete da probate kompletnu kolekciju u veličinama od 31 do 40, uz prethodnu najavu na ${BRAND.phoneLabel}, ili da poručite online uz besplatnu dostavu i plaćanje pouzećem.`;
  const rs = c.country === "RS";
  if (c.stores.length) {
    const base = `EXIT muške farmerke u ${c.inName} možete da probate u ${joinStores(c.stores)}. Šijemo ih u Novom Pazaru u veličinama od 31 do 40.`;
    return rs
      ? `${base} Ako vašeg broja nema, poručite online: dostava je besplatna, a plaćate kuriru kad paket stigne.`
      : base;
  }
  if (c.listedPartner)
    return `EXIT muške farmerke u ${c.inName} prodaje butik sa našeg spiska prodajnih mesta. Pišite nam na Viber ili WhatsApp (${BRAND.phoneLabel}) i javićemo vam adresu.${rs ? " Možete i da poručite online: dostava je besplatna, a plaćate kad paket stigne." : ""}`;
  return `EXIT muške farmerke za ${c.name} poručujete online na exit.fashion, u veličinama od 31 do 40. Dostava je besplatna, a plaćate kuriru kad paket stigne.`;
}

/** Cene u BiH: preračun u KM; paketi i dostava važe samo za porudžbine u Srbiji, pa se ne pominju. */
const BA_PRICES = [
  { label: "Slim farmerke i chino", rsd: 6950 },
  { label: "Ostali krojevi i cargo džeparke", rsd: 7990 },
  { label: "Pojedini modeli sa cijepanjem", rsd: 8750 },
];
const BA_NOTE = "Iznos je preračunat iz dinara. Tačnu cijenu vam kaže radnja.";
const BA_PRICE_TEXT = `Slim farmerke i chino pantalone su oko ${km(6950)}, farmerke ostalih krojeva i cargo džeparke oko ${km(7990)}, a pojedini modeli sa cijepanjem oko ${km(8750)}. ${BA_NOTE}`;

function faqFor(c: CityPage) {
  const rs = c.country === "RS";
  const where = c.stores.length
    ? {
        q: `Gde u ${c.inName} mogu da kupim EXIT farmerke?`,
        a: `U ${joinStores(c.stores)}${c.stores.some((s) => s.phone) ? ` (${c.stores.filter((s) => s.phone).map((s) => `${s.name}: ${s.phone}`).join("; ")})` : ""}.`,
      }
    : c.slug === "novi-pazar"
      ? {
          q: "Gde u Novom Pazaru mogu da kupim EXIT farmerke?",
          a: `U EXIT radionici, ${BRAND.streetAddress}, uz najavu na ${BRAND.phoneLabel}, ili online na exit.fashion.`,
        }
      : c.listedPartner
        ? {
            q: `Gde u ${c.inName} mogu da kupim EXIT farmerke?`,
            a: `U butiku sa našeg spiska prodajnih mesta. Adresu vam javljamo na Viber ili WhatsApp, ${BRAND.phoneLabel}.`,
          }
        : {
            q: `Ima li EXIT radnju u ${c.inName}?`,
            a: `Trenutno nema. EXIT farmerke za ${c.name} poručujete online na exit.fashion.`,
          };
  const list = [
    where,
    { q: "Koliko koštaju EXIT muške farmerke?", a: c.country === "BA" ? BA_PRICE_TEXT : `${PRICE_LIST_TEXT} ${bundleSentence()}` },
    { q: "Koje veličine postoje?", a: "31, 32, 33, 34, 36, 38 i 40. Brojevi prate Levi's veličine: ako nosite Levi's, uzmite isti broj." },
  ];
  if (c.slug === "novi-pazar")
    list.push({
      q: "Da li su EXIT farmerke kopija neke marke?",
      a: "Nisu. EXIT je domaća marka sa svojim krojevima, etiketom i radionicom u Novom Pazaru.",
    });
  if (rs)
    list.push({
      q: `Koliko košta dostava ${c.slug === "novi-pazar" ? "u Novi Pazar" : `za ${c.name}`}?`,
      a: `Dostava po celoj Srbiji je besplatna, a plaćate kuriru pri preuzimanju. Zamena veličine je besplatna u roku od ${SIZE_EXCHANGE.days} dana.`,
    });
  return list;
}

export const Route = createFileRoute("/muske-farmerke-{$grad}")({
  loader: ({ params }) => {
    if (REMOVED_CITY_SLUGS.includes(params.grad)) throw redirect({ to: "/prodajna-mesta", statusCode: 301 });
    const city = findCity(params.grad);
    if (!city) throw notFound();
    return { slug: city.slug };
  },
  head: ({ loaderData }) => {
    const city = loaderData ? findCity(loaderData.slug) : undefined;
    if (!city) return {};
    const url = `${BRAND.url}${cityPath(city.slug)}`;
    const title = titleFor(city);
    const description = descriptionFor(city);
    const faq = faqFor(city);
    const graph: Record<string, unknown>[] = [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: title,
        description,
        inLanguage: "sr-Latn",
        isPartOf: { "@id": `${BRAND.url}/#website` },
        about: { "@id": `${BRAND.url}/#organization` },
        publisher: { "@id": `${BRAND.url}/#organization` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Početna", item: `${BRAND.url}/` },
          { "@type": "ListItem", position: 2, name: "Prodajna mesta", item: `${BRAND.url}/prodajna-mesta` },
          { "@type": "ListItem", position: 3, name: city.name, item: url },
        ],
      },
      ...city.stores.map((s, i) => ({
        "@type": "ClothingStore",
        "@id": `${url}#radnja-${i + 1}`,
        name: `${s.name} ${city.name}`.replace(`${city.name} ${city.name}`, city.name),
        brand: { "@id": `${BRAND.url}/#organization` },
        parentOrganization: { "@id": `${BRAND.url}/#organization` },
        address: {
          "@type": "PostalAddress",
          streetAddress: s.street,
          addressLocality: city.name,
          postalCode: s.postalCode,
          addressCountry: city.country,
        },
        ...(s.lat && s.lon ? { geo: { "@type": "GeoCoordinates", latitude: s.lat, longitude: s.lon } } : {}),
        url,
        ...(storeMedia(s.slug) ? { image: `${BRAND.url}${storeMedia(s.slug)!.photos[0].src}` } : {}),
        hasMap: mapsUrl(s, city.name),
        ...(s.phoneE164 ? { telephone: s.phoneE164 } : {}),
        ...(s.instagram ? { sameAs: [s.instagram] } : {}),
      })),
      {
        "@type": "FAQPage",
        mainEntity: faq.map(({ q, a }) => ({
          "@type": "Question",
          name: q,
          acceptedAnswer: { "@type": "Answer", text: a },
        })),
      },
    ];
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: url },
        ...city.stores.flatMap((s) => storeMedia(s.slug) ?? []).slice(0, 1).map((m) => ({ property: "og:image", content: `${BRAND.url}${m.share}` })),
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }),
        },
      ],
    };
  },
  component: CityPageView,
});

function CityPageView() {
  const { slug } = Route.useLoaderData();
  const city = findCity(slug)!;
  const rs = city.country === "RS";
  const bosnia = city.country === "BA";
  useRememberKm(bosnia);
  const faq = faqFor(city);
  const near = city.near.map(findCity).filter((c): c is CityPage => !!c);

  return (
    <Layout>
      <section className="bg-foreground text-background">
        <div className="container-x py-16 md:py-24">
          <nav aria-label="Putanja" className="text-[11px] text-background/60">
            <Link to="/" className="hover:text-background">Početna</Link>
            <span aria-hidden="true"> › </span>
            <Link to="/prodajna-mesta" className="hover:text-background">Prodajna mesta</Link>
            <span aria-hidden="true"> › </span>
            <span className="text-background/85">{city.name}</span>
          </nav>
          <h1 className="mt-7 h1-editorial text-background">{city.stores.length ? `EXIT ${city.name}: muške farmerke` : `Muške farmerke u ${city.inName}`}</h1>
          <p className="mt-6 max-w-2xl text-background/80 leading-relaxed">{introFor(city)}</p>
          {bosnia && <p className="mt-5 text-2xl font-bold text-background">Većina modela oko {km(BA_PRICES[0].rsd)}</p>}
        </div>
      </section>

      <section className="section-pad">
        <div className="container-x mx-auto max-w-4xl">
          {city.stores.length > 0 && (
            <>
              <h2 className="text-xl font-semibold md:text-2xl">
                {city.stores.length > 1 ? `EXIT radnje u ${city.inName}` : `EXIT radnja u ${city.inName}`}
              </h2>
              <ul className="mt-5 grid gap-5 md:grid-cols-2">
                {city.stores.map((s) => {
                  const photo = storeMedia(s.slug)?.photos[0];
                  return (
                  <li key={s.street} className="exit-store-card rounded-[var(--radius-card,12px)] border border-border">
                    {photo && (
                      <Link to="/radnja/$slug" params={{ slug: s.slug }} tabIndex={-1} aria-hidden="true">
                        <img src={photo.small} width={photo.width} height={photo.height} alt={photo.alt} decoding="async" />
                      </Link>
                    )}
                    <div className="p-6">
                    <h3 className="text-lg font-semibold">
                      <Link to="/radnja/$slug" params={{ slug: s.slug }} className="hover:underline underline-offset-4">{s.name}</Link>
                    </h3>
                    <p className="mt-2 text-foreground/80">
                      {s.street}, {s.postalCode} {city.name}
                      {city.country !== "RS" ? `, ${COUNTRY_NAME[city.country]}` : ""}
                    </p>
                    {s.phone && s.phoneE164 && (
                      <p className="mt-1">
                        <a href={`tel:${s.phoneE164}`} className="tabular-nums underline underline-offset-4">{s.phone}</a>
                      </p>
                    )}
                    <div className="mt-4 flex flex-wrap gap-3">
                      <Link to="/radnja/$slug" params={{ slug: s.slug }} className="btn-primary">Stranica radnje</Link>
                      <a href={mapsUrl(s, city.name)} className="btn-outline" target="_blank" rel="noopener">Otvori na mapi</a>
                      {s.instagram && (
                        <a href={s.instagram} className="btn-outline" target="_blank" rel="noopener">Instagram</a>
                      )}
                    </div>
                    </div>
                  </li>
                  );
                })}
              </ul>
            </>
          )}

          <div className={city.stores.length ? "mt-14" : ""}>
            <h2 className="text-xl font-semibold md:text-2xl">EXIT i {city.name}</h2>
            <p className="mt-4 text-foreground/85 leading-relaxed">{city.local}</p>
          </div>

          {city.slug === "novi-pazar" && (
            <div className="mt-14">
              <h2 className="text-xl font-semibold md:text-2xl">Šta su pazarske farmerke</h2>
              <p className="mt-4 text-foreground/85 leading-relaxed">
                Novi Pazar je grad teksasa: ovde se farmerke kroje i šiju decenijama. Pod tim imenom se prodaje
                svašta, od odličnih farmerki do kopija poznatih marki. Zato gledajte ko ih je sašio i da li stoji iza
                njih imenom i adresom. Iza ovih stoji {BRAND.legalName}, {BRAND.streetAddress}.
              </p>
              <h2 className="mt-10 text-xl font-semibold">Kako da prepoznate dobre</h2>
              <p className="mt-4 text-foreground/85 leading-relaxed">
                Pogledajte sastav (naše su 98% pamuk, 2% elastin), pipnite debljinu teksasa, izvrnite ih i proverite
                šavove u međunožju i na džepovima. I proverite možete li da zamenite broj ako ne odgovara.
              </p>
              <Link to="/jeans" className="btn-primary mt-6">Pogledajte pazarske farmerke</Link>
            </div>
          )}

          {bosnia && (
            <div className="mt-14">
              <h2 className="text-xl font-semibold md:text-2xl">Cijene u konvertibilnim markama</h2>
              <dl className="mt-4 max-w-md">
                {BA_PRICES.map((p) => (
                  <div key={p.label} className="flex items-baseline justify-between gap-6 border-b border-border py-3">
                    <dt className="text-foreground/85">{p.label}</dt>
                    <dd className="text-xl font-bold tabular-nums whitespace-nowrap">oko {km(p.rsd)}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-sm text-foreground/70">{BA_NOTE} Kurs od {KM_RATE_DATE}</p>
            </div>
          )}

          <div className="mt-14">
            <h2 className="text-xl font-semibold md:text-2xl">Koji kroj da izaberete</h2>
            <ul className="mt-4 space-y-2 text-foreground/85 leading-relaxed">
              <li><strong>Slim:</strong> uzak celom dužinom, prati liniju noge.</li>
              <li><strong>Regular Slim:</strong> više mesta u butini, sužava se ka dnu.</li>
              <li><strong>Regular:</strong> opušteniji i širi od Regular Slim, ravan do dna.</li>
            </ul>
            <p className="mt-4 text-foreground/85 leading-relaxed">
              Brojevi prate Levi's veličine.{" "}
              <Link to="/vodic-za-farmerke" className="underline underline-offset-4">Vodič za kroj i veličinu</Link>
              {" · "}
              <Link to="/moj-kroj" className="underline underline-offset-4">Pronađite svoj broj</Link>
            </p>
          </div>

          <div className="mt-14">
            <h2 className="text-xl font-semibold md:text-2xl">{rs ? `Poručite online ${city.slug === "novi-pazar" ? "u Novom Pazaru" : `za ${city.name}`}` : "Pitanja o kupovini"}</h2>
            {rs ? (
              <ul className="mt-4 space-y-2 text-foreground/85 leading-relaxed">
                <li>Besplatna dostava na adresu, plaćanje pouzećem, bez kartice i avansa.</li>
                <li>Paket šaljemo za 1–2 radna dana, a kurir obično stiže dan ili dva kasnije.</li>
                <li>Zamena veličine je besplatna u roku od {SIZE_EXCHANGE.days} dana.</li>
              </ul>
            ) : (
              <p className="mt-4 text-foreground/85 leading-relaxed">
                Za sva pitanja o modelima, veličinama i kupovini pišite nam na Viber ili WhatsApp.
              </p>
            )}
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/katalog" className="btn-outline">Pogledajte modele</Link>
              <a href={BRAND.whatsapp} className="btn-outline tabular-nums">{BRAND.phoneLabel}</a>
            </div>
          </div>

          <div className="mt-14">
            <h2 className="text-xl font-semibold md:text-2xl">Česta pitanja</h2>
            <dl className="mt-4 space-y-5">
              {faq.map(({ q, a }) => (
                <div key={q}>
                  <dt className="font-semibold">{q}</dt>
                  <dd className="mt-1 text-foreground/80 leading-relaxed">{a}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="mt-14 border-t border-border pt-10">
            <h2 className="text-xl font-semibold md:text-2xl">EXIT u drugim gradovima</h2>
            <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {near.map((n) => (
                <li key={n.slug}>
                  <Link to="/muske-farmerke-{$grad}" params={{ grad: n.slug }} className="underline underline-offset-4">
                    Muške farmerke {n.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link to="/prodajna-mesta" className="underline underline-offset-4">Sva prodajna mesta</Link>
              </li>
            </ul>
          </div>
        </div>
      </section>
    </Layout>
  );
}
