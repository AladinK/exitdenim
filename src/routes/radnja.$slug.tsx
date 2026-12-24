import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Instagram,
  MapPin,
  Navigation,
  Phone,
  Play,
  X,
} from "lucide-react";
import { Layout } from "@/components/Layout";
import { PartnerOnly } from "@/components/PartnerOnly";
import { ProductCard } from "@/components/ProductCard";
import { HERO_POSTER } from "@/components/hero/Hero";
import { BRAND, SIZE_EXCHANGE } from "@/lib/brand";
import { loadCatalog } from "@/lib/catalog-loader";
import { landingByPath, landingItems } from "@/lib/landing-pages";
import { productsQuery } from "@/lib/product-queries";
import {
  COUNTRY_NAME,
  HOURS_CHECKED,
  findStore,
  mapsUrl,
  type CityStore,
  type StoreCity,
  type StoreMedia,
  type StoreNetwork,
  type StorePhoto,
  type WeekHours,
} from "@/lib/radnje";

// Stranica jedne EXIT radnje (vlasnik, 23. 12. 2026: „napravi da njihovi pageovi budu ko njihove
// web stranice“ i „njene originalne kontakte sad tu stavi“). Radnja je u prvom planu, kao da je
// ovo njen sajt: njeno ime, telefon, adresa, radno vreme i Instagram, onako kako ih sama navodi na
// svom Google profilu i Instagramu. Fotografije i snimci su sadržaj same radnje (vlasnik je
// 23. 12. 2026. potvrdio da su butici njegovi), vidi src/lib/radnje-foto.ts; radnja koja ih nema
// dobija stranicu bez fotografije radnje. Od 24. 12. 2026. stranu vidi samo odobren biznis nalog. Ocene i recenzije se ne prikazuju.

const DAYS = ["Ponedeljak", "Utorak", "Sreda", "Četvrtak", "Petak", "Subota", "Nedelja"] as const;
const short = (t: string) => t.replace(/^0/, "").replace(/:00$/, "");
const span = (h: [string, string] | null) => (h ? `${short(h[0])}–${short(h[1])} h` : "zatvoreno");

/** Dani sa istim radnim vremenom spojeni u jedan red: „Ponedeljak – petak 9–21 h“. */
function groupedHours(hours: WeekHours) {
  const rows: { days: string; text: string; from: number; to: number }[] = [];
  hours.forEach((h, i) => {
    const text = span(h);
    const last = rows[rows.length - 1];
    if (last && last.text === text) {
      last.to = i;
      last.days = `${DAYS[last.from]} – ${DAYS[i].toLowerCase()}`;
    } else rows.push({ days: DAYS[i], text, from: i, to: i });
  });
  return rows;
}

const displayName = (s: CityStore, c: StoreCity) =>
  s.name.toLowerCase().includes(c.name.toLowerCase()) ? s.name : `${s.name} ${c.name}`;

/** Da li je radnja sada otvorena, po lokalnom vremenu (Srbija, BiH i Crna Gora su u istoj zoni). */
function useOpenNow(hours: WeekHours | undefined) {
  const [state, setState] = useState<{ open: boolean; today: number; until?: string } | null>(null);
  useEffect(() => {
    if (!hours) return;
    const tick = () => {
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Belgrade",
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).formatToParts(new Date());
      const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
      const day = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(get("weekday"));
      const now = `${get("hour")}:${get("minute")}`;
      const h = hours[day];
      setState(
        h && now >= h[0] && now < h[1]
          ? { open: true, today: day, until: short(h[1]) }
          : { open: false, today: day },
      );
    };
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, [hours]);
  return state;
}

export const Route = createFileRoute("/radnja/$slug")({
  loader: async ({ context }) => {
    await loadCatalog(context.queryClient);
  },
  // Naslov i opis namerno ne pominju radnju: isti su za svaku adresu, i za nepostojeću.
  head: () => ({
    meta: [
      { title: "EXIT radnja, samo za partnere" },
      { name: "description", content: "Stranica radnje je dostupna uz odobren biznis nalog." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: StoreRoute,
});

function StoreRoute() {
  const { slug } = Route.useParams();
  return (
    <PartnerOnly path={`/radnja/${slug}`}>
      {(network) => <StorePage key={slug} network={network} slug={slug} />}
    </PartnerOnly>
  );
}

const HERO_SIZES = "(min-width: 900px) 560px, 100vw";
const srcSet = (p: StorePhoto) =>
  p.smallWidth < p.width
    ? `${p.small} ${p.smallWidth}w, ${p.src} ${p.width}w`
    : `${p.src} ${p.width}w`;

/** Fotografije iz radnje; dodir otvara fotografiju preko celog ekrana. */
function StoreGallery({
  photos,
  handle,
  instagram,
}: {
  photos: StorePhoto[];
  handle?: string;
  instagram?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const open = (i: number) => {
    setIndex(i);
    dialog.current?.showModal();
  };
  const step = (d: number) => setIndex((i) => (i + d + photos.length) % photos.length);
  const current = photos[index];
  return (
    <section id="iz-radnje" aria-labelledby="iz-radnje-naslov" className="exit-store-gallery">
      <div className="exit-store-gallery-head">
        <h2 id="iz-radnje-naslov" className="exit-store-h2">
          Pogledajte radnju
        </h2>
        {instagram && (
          <a href={instagram} target="_blank" rel="noopener">
            Još na Instagramu {handle}
          </a>
        )}
      </div>
      <ul>
        {photos.map((p, i) => (
          <li key={p.src}>
            <button type="button" onClick={() => open(i)} aria-label={`Uvećaj: ${p.alt}`}>
              <img
                src={p.small}
                srcSet={srcSet(p)}
                sizes="(min-width: 900px) 350px, 50vw"
                width={p.width}
                height={p.height}
                alt={p.alt}
                loading="lazy"
                decoding="async"
              />
            </button>
          </li>
        ))}
      </ul>
      <dialog
        ref={dialog}
        className="exit-store-lightbox"
        aria-label="Fotografije radnje"
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") step(1);
          if (e.key === "ArrowLeft") step(-1);
        }}
      >
        <img
          src={current.src}
          width={current.width}
          height={current.height}
          alt={current.alt}
          loading="lazy"
        />
        <div>
          <button type="button" onClick={() => step(-1)} aria-label="Prethodna fotografija">
            <ChevronLeft aria-hidden="true" />
          </button>
          <span className="tabular-nums">
            {index + 1} / {photos.length}
          </span>
          <button type="button" onClick={() => step(1)} aria-label="Sledeća fotografija">
            <ChevronRight aria-hidden="true" />
          </button>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Zatvori">
            <X aria-hidden="true" />
          </button>
        </div>
      </dialog>
    </section>
  );
}

/** Snimak radnje bez zvuka; fajl se skida tek kad ga posetilac pokrene. */
function StoreTour({ media, name }: { media: StoreMedia; name: string }) {
  const [playing, setPlaying] = useState(false);
  const video = media.video!;
  const poster = media.photos[0];
  return (
    <section className="exit-store-tour" aria-labelledby="obilazak-naslov">
      <div>
        <h2 id="obilazak-naslov" className="exit-store-h2">
          Prošetajte kroz radnju
        </h2>
        <p>
          Od izloga do polica, za {video.seconds} sekundi. Snimak je iz radnje {name}, bez zvuka.
        </p>
      </div>
      <div
        className="exit-store-tour-frame"
        style={{ aspectRatio: `${video.width} / ${video.height}` }}
      >
        {playing ? (
          <video
            src={video.src}
            width={video.width}
            height={video.height}
            autoPlay
            muted
            playsInline
            controls
            aria-label={`Snimak radnje ${name}`}
          />
        ) : (
          <button type="button" onClick={() => setPlaying(true)}>
            <img
              style={{ objectPosition: media.focus }}
              src={poster.small}
              width={poster.width}
              height={poster.height}
              alt=""
              loading="lazy"
              decoding="async"
            />
            <span>
              <Play className="h-5 w-5" aria-hidden="true" /> Pusti snimak
            </span>
          </button>
        )}
      </div>
    </section>
  );
}

function StorePage({ network, slug }: { network: StoreNetwork; slug: string }) {
  const found = findStore(network.cities, slug);
  if (!found) {
    return (
      <Layout>
        <section className="section-pad">
          <div className="container-x mx-auto max-w-2xl">
            <h1 className="text-3xl md:text-4xl">Ova radnja nije na spisku</h1>
            <Link to="/prodajna-mesta" className="btn-outline mt-7 inline-flex">
              Sva prodajna mesta
            </Link>
          </div>
        </section>
      </Layout>
    );
  }
  return <StoreView city={found.city} store={found.store} media={network.media[slug]} />;
}

function StoreView({
  city,
  store,
  media,
}: {
  city: StoreCity;
  store: CityStore;
  media?: StoreMedia;
}) {
  const { data } = useSuspenseQuery(productsQuery());
  const models = landingItems(landingByPath("/jeans"), data ?? [])
    .filter((p) => p.slug)
    .slice(0, 4);
  const openNow = useOpenNow(store.hours);
  const name = displayName(store, city);
  const rs = city.country === "RS";
  const map = mapsUrl(store, city.name);
  const address = `${store.street}, ${store.postalCode} ${city.name}${rs ? "" : `, ${COUNTRY_NAME[city.country]}`}`;
  const igHandle = store.instagram
    ?.replace(/^https?:\/\/(www\.)?instagram\.com\//, "@")
    .replace(/\/$/, "");
  const hero = media?.photos[0];
  const others = city.stores.filter((s) => s.slug !== store.slug);

  return (
    <Layout>
      <div className="exit-store">
        <section className={hero ? "exit-store-top has-photo" : "exit-store-top"}>
          {hero && (
            <img
              className="exit-store-hero"
              style={media?.focus ? { objectPosition: media.focus } : undefined}
              src={hero.src}
              srcSet={srcSet(hero)}
              sizes={HERO_SIZES}
              width={hero.width}
              height={hero.height}
              alt={hero.alt}
              fetchPriority="high"
            />
          )}
          <div className="exit-store-intro">
            <nav aria-label="Putanja" className="exit-store-crumbs">
              <Link to="/prodajna-mesta">Prodajna mesta</Link>
              <span aria-hidden="true"> › </span>
              {city.name}
            </nav>
            <h1 className="exit-store-name">{name}</h1>
            <p className="exit-store-address">{address}</p>
            {openNow && (
              <p className={openNow.open ? "exit-store-status is-open" : "exit-store-status"}>
                <span aria-hidden="true" />
                {openNow.open ? `Sada otvoreno, do ${openNow.until} h` : "Sada zatvoreno"}
              </p>
            )}
            <div className="exit-store-actions">
              {store.phone && store.phoneE164 && (
                <a href={`tel:${store.phoneE164}`} className="btn-primary tabular-nums">
                  <Phone className="h-4 w-4" aria-hidden="true" /> Pozovi {store.phone}
                </a>
              )}
              <a href={map} className="btn-outline" target="_blank" rel="noopener">
                <Navigation className="h-4 w-4" aria-hidden="true" /> Kako do radnje
              </a>
              {store.instagram && (
                <a href={store.instagram} className="btn-outline" target="_blank" rel="noopener">
                  <Instagram className="h-4 w-4" aria-hidden="true" /> {igHandle}
                </a>
              )}
            </div>
            <nav aria-label="Na ovoj stranici" className="exit-store-tabs">
              {media && <a href="#iz-radnje">Fotografije</a>}
              {store.hours && <a href="#radno-vreme">Radno vreme</a>}
              <a href="#kontakt">Kontakt</a>
              <a href="#farmerke">Farmerke</a>
              <a href="#o-radnji">O radnji</a>
            </nav>
          </div>
        </section>

        {store.offer && (
          <section className="container-x exit-store-offer" aria-label="Šta radnja drži">
            <h2>U radnji</h2>
            <ul>
              {store.offer.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>
          </section>
        )}

        {media && (
          <div className="container-x">
            <StoreGallery
              photos={media.photos.slice(1)}
              handle={igHandle}
              instagram={store.instagram}
            />
          </div>
        )}
        {media?.video && (
          <div className="container-x">
            <StoreTour media={media} name={name} />
          </div>
        )}

        <section className="container-x mx-auto max-w-5xl py-12 md:py-16 grid gap-10 md:grid-cols-2">
          {store.hours && (
            <div id="radno-vreme">
              <h2 className="exit-store-h2">
                <Clock className="h-5 w-5" aria-hidden="true" /> Radno vreme
              </h2>
              <table className="exit-store-hours">
                <tbody>
                  {groupedHours(store.hours).map((r) => {
                    const today = openNow && openNow.today >= r.from && openNow.today <= r.to;
                    return (
                      <tr key={r.days} className={today ? "is-today" : undefined}>
                        <th scope="row">{r.days}</th>
                        <td>{r.text}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="exit-store-note">
                Prema Google profilu radnje, {HOURS_CHECKED} Za praznike radnja može raditi
                drugačije, pa je najsigurnije da pozovete.
              </p>
            </div>
          )}

          <div id="kontakt">
            <h2 className="exit-store-h2">
              <MapPin className="h-5 w-5" aria-hidden="true" /> Kontakt
            </h2>
            <dl className="exit-store-contact">
              <div>
                <dt>Adresa</dt>
                <dd>
                  <a href={map} target="_blank" rel="noopener">
                    {address}
                  </a>
                </dd>
              </div>
              {store.phone && store.phoneE164 && (
                <div>
                  <dt>Telefon</dt>
                  <dd>
                    <a href={`tel:${store.phoneE164}`} className="tabular-nums">
                      {store.phone}
                    </a>
                  </dd>
                </div>
              )}
              {store.instagram && (
                <div>
                  <dt>Instagram</dt>
                  <dd>
                    <a href={store.instagram} target="_blank" rel="noopener">
                      {igHandle}
                    </a>
                  </dd>
                </div>
              )}
            </dl>
            <p className="exit-store-note">
              {store.phone
                ? "Ako dolazite po određeni broj, pozovite radnju pre dolaska da proverite da li je tu."
                : `Za pitanja o broju i modelu pišite EXIT-u na Viber ili WhatsApp: ${BRAND.phoneLabel}.`}
            </p>
          </div>
        </section>

        <section id="farmerke" className="container-x mx-auto max-w-5xl pb-12 md:pb-16">
          {!media && (
            <figure className="exit-store-photo">
              <picture>
                <source
                  media={HERO_POSTER.wide.media}
                  srcSet={HERO_POSTER.wide.url}
                  width={HERO_POSTER.wide.width}
                  height={HERO_POSTER.wide.height}
                />
                <img
                  src={HERO_POSTER.phone.url}
                  width={HERO_POSTER.phone.width}
                  height={HERO_POSTER.phone.height}
                  alt={HERO_POSTER.alt}
                  loading="lazy"
                  decoding="async"
                />
              </picture>
              <figcaption>
                EXIT farmerke šijemo od 1991. u sopstvenoj radionici u Novom Pazaru.
              </figcaption>
            </figure>
          )}
          <h2 className={media ? "exit-store-h2" : "exit-store-h2 mt-10"}>
            EXIT farmerke u ovoj radnji
          </h2>
          <p className="mt-3 max-w-2xl text-foreground/80 leading-relaxed">
            U radnji {name} možete da probate EXIT muške farmerke pre kupovine. Kroj i broj su isti
            od serije do serije, pa broj koji vam odgovara u radnji
            {rs ? " možete kasnije da poručite i online." : " ostaje isti i kod sledeće kupovine."}
          </p>
          {models.length > 0 && (
            <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-x-3 md:gap-x-5 gap-y-8">
              {models.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
          <p className="mt-6 text-sm text-foreground/70">
            Šta je trenutno na polici zna radnja.{" "}
            {rs ? "Ako vašeg broja nema, poručite online: plaćate kuriru kad paket stigne." : ""}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/katalog" className="btn-outline">
              Svi EXIT modeli
            </Link>
            {rs && (
              <span className="self-center text-sm text-foreground/70">
                Zamena veličine je besplatna u roku od {SIZE_EXCHANGE.days} dana.
              </span>
            )}
          </div>
        </section>

        <section
          id="o-radnji"
          className="container-x mx-auto max-w-5xl pb-16 md:pb-24 border-t border-border pt-12"
        >
          <h2 className="exit-store-h2">O radnji</h2>
          <p className="mt-3 max-w-2xl text-foreground/85 leading-relaxed">{city.local}</p>
          {others.length > 0 && (
            <p className="mt-6 text-sm">
              Druga EXIT radnja u gradu:{" "}
              {others.map((o) => (
                <Link
                  key={o.slug}
                  to="/radnja/$slug"
                  params={{ slug: o.slug }}
                  className="underline underline-offset-4"
                >
                  {o.name}, {o.street}
                </Link>
              ))}
            </p>
          )}
          <p className="mt-6 text-sm">
            <Link to="/prodajna-mesta" className="underline underline-offset-4">
              Sva EXIT prodajna mesta
            </Link>
          </p>
        </section>

        <div className="exit-store-bar" aria-label="Brzi kontakt">
          {store.phone && store.phoneE164 && (
            <a href={`tel:${store.phoneE164}`}>
              <Phone className="h-4 w-4" aria-hidden="true" /> Pozovi
            </a>
          )}
          <a href={map} target="_blank" rel="noopener">
            <Navigation className="h-4 w-4" aria-hidden="true" /> Mapa
          </a>
        </div>
      </div>
    </Layout>
  );
}
