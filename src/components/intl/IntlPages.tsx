import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import { HERO_POSTER } from "@/components/hero/Hero";
import { IntlCard, IntlPrice } from "@/components/intl/IntlCard";
import { IntlLayout } from "@/components/intl/IntlLayout";
import { SmartImg } from "@/components/SmartImg";
import { BRAND } from "@/lib/brand";
import { GALLERY_SIZES, GALLERY_WIDTHS, THUMB_WIDTHS } from "@/lib/image-urls";
import { INTL_PATHS, intlProductPath, whatsappLink, type Lang } from "@/lib/intl";
import {
  FIT_LABEL,
  FIT_ORDER,
  FIT_TEXT,
  KIND_LABEL,
  availableSizes,
  byComfort,
  intlDescription,
  intlFabric,
  intlKind,
  intlName,
  intlWeight,
  type Kind,
} from "@/lib/intl-products";
import { INTL_TEXT } from "@/lib/intl-text";
import { catalogStateQuery, productsQuery } from "@/lib/product-queries";
import type { ProductWithStock } from "@/lib/products.functions";

const hasStock = (p: ProductWithStock) =>
  availableSizes(p.stock as Record<string, number>).some((s) => s.available);

function Fits({ lang, fits }: { lang: Lang; fits: string[] }) {
  return (
    <dl className="intl-fits">
      {fits.map((fit) => (
        <div key={fit}>
          <dt>{FIT_LABEL[fit][lang]}</dt>
          <dd>{FIT_TEXT[fit][lang]}</dd>
        </div>
      ))}
    </dl>
  );
}

export function IntlHome({ lang }: { lang: Lang }) {
  const t = INTL_TEXT[lang];
  const to = INTL_PATHS[lang];
  const { data: products } = useSuspenseQuery(productsQuery());
  // Najudobniji krojevi, po dva modela od svakog, da se odmah vidi razlika.
  const picks = ["Regular Slim", "Relaxed", "Bootcut", "Cropped"]
    .flatMap((fit) => products.filter((p) => intlKind(p) === "jeans" && p.fit === fit && hasStock(p)).sort(byComfort).slice(0, 3))
    .slice(0, 8);
  return (
    <IntlLayout lang={lang}>
      <section className="intl-hero" aria-labelledby="intl-title">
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
            alt={t.hero.alt}
            fetchPriority="high"
          />
        </picture>
        <div className="intl-hero-body">
          <h1 id="intl-title">{t.hero.title}</h1>
          <p>{t.hero.lead}</p>
          <div className="intl-actions">
            <Link to={to.shop as string} className="btn-primary">{t.hero.cta}</Link>
            <Link to={to.help as string} className="btn-outline">{t.hero.second}</Link>
          </div>
        </div>
      </section>

      {picks.length > 0 && (
        <section className="container-x intl-section" aria-labelledby="intl-models">
          <div className="intl-head">
            <h2 id="intl-models">{t.models.title}</h2>
            <Link to={to.shop as string} className="intl-link">{t.models.all}</Link>
          </div>
          <div className="intl-grid">
            {picks.map((p) => <IntlCard key={p.id} product={p} lang={lang} />)}
          </div>
        </section>
      )}

      <section className="container-x intl-section intl-two" aria-labelledby="intl-fits">
        <div>
          <h2 id="intl-fits">{t.fits.title}</h2>
          <p className="intl-lead">{t.fits.lead}</p>
        </div>
        <Fits lang={lang} fits={["Regular Slim", "Relaxed", "Bootcut", "Cropped"]} />
      </section>

      <section className="intl-workshop" aria-labelledby="intl-workshop">
        <img
          src="/media/vodic/exit-teksas-kontejneri.webp"
          alt={t.workshop.alt}
          loading="lazy"
          decoding="async"
        />
        <div>
          <h2 id="intl-workshop">{t.workshop.title}</h2>
          <p className="intl-lead">{t.workshop.text}</p>
          <dl>
            {t.workshop.facts.map(([value, label]) => (
              <div key={label}>
                <dt>{value}</dt>
                <dd>{label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="container-x intl-section intl-brands" aria-labelledby="intl-brands">
        <div>
          <h2 id="intl-brands">{t.brands.title}</h2>
          <p className="intl-lead">{t.brands.text}</p>
        </div>
        <Link to={to.production as string} className="btn-outline">{t.brands.cta}</Link>
      </section>
    </IntlLayout>
  );
}

export function IntlShop({ lang }: { lang: Lang }) {
  const t = INTL_TEXT[lang];
  const { data: products } = useSuspenseQuery(productsQuery());
  const { data: state } = useSuspenseQuery(catalogStateQuery());
  const [filter, setFilter] = useState<string>("all");
  const kinds = (["chino", "cargo"] as Kind[]).filter((k) => products.some((p) => intlKind(p) === k));
  const fits = FIT_ORDER.filter(
    (f) => f !== "Cargo" && products.some((p) => intlKind(p) === "jeans" && p.fit === f),
  );
  const matches = (p: ProductWithStock) =>
    filter === "all" ||
    (filter.startsWith("fit:")
      ? intlKind(p) === "jeans" && p.fit === filter.slice(4)
      : intlKind(p) === filter);
  const shown = products
    .filter(matches)
    .sort((a, b) => Number(hasStock(b)) - Number(hasStock(a)) || Number(intlKind(b) === "jeans") - Number(intlKind(a) === "jeans") || byComfort(a, b));
  const label = (k: Kind) => {
    const text = KIND_LABEL[k][lang];
    return text.charAt(0).toUpperCase() + text.slice(1);
  };
  return (
    <IntlLayout lang={lang}>
      <section className="container-x intl-section">
        <h1>{t.shop.title}</h1>
        <p className="intl-lead">{t.shop.lead}</p>
        {state === "down" && <p role="status" className="intl-lead">{t.shop.down}</p>}
        {products.length > 0 && (
          <>
            <div className="intl-filter" role="group" aria-label={t.shop.title}>
              {[
                { id: "all", text: t.shop.all },
                ...fits.map((f) => ({ id: `fit:${f}`, text: FIT_LABEL[f][lang] })),
                ...kinds.map((k) => ({ id: k as string, text: label(k) })),
              ].map((o) => (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={filter === o.id}
                  onClick={() => setFilter(o.id)}
                >
                  {o.text}
                </button>
              ))}
            </div>
            <p className="intl-count" aria-live="polite">{t.shop.count(shown.length)}</p>
            <div className="intl-grid">
              {shown.map((p) => <IntlCard key={p.id} product={p} lang={lang} />)}
            </div>
          </>
        )}
      </section>
    </IntlLayout>
  );
}

export function IntlNotFound({ lang }: { lang: Lang }) {
  const t = INTL_TEXT[lang];
  return (
    <IntlLayout lang={lang}>
      <section className="container-x intl-section">
        <h1>{t.product.notFound}</h1>
        <div className="intl-actions">
          <Link to={INTL_PATHS[lang].shop as string} className="btn-primary">{t.models.all}</Link>
        </div>
      </section>
    </IntlLayout>
  );
}

export function IntlProduct({ lang, product }: { lang: Lang; product: ProductWithStock }) {
  const t = INTL_TEXT[lang];
  const { data: all } = useSuspenseQuery(productsQuery());
  const [size, setSize] = useState<string | null>(null);
  const [photo, setPhoto] = useState(0);
  const name = intlName(product, lang);
  const photos = [product.image_url, ...(product.gallery ?? [])].filter(
    (src, i, list): src is string => !!src && list.indexOf(src) === i,
  );
  const sizes = availableSizes(product.stock as Record<string, number>);
  const similar = all
    .filter((p) => p.id !== product.id && p.fit === product.fit && hasStock(p))
    .slice(0, 4);
  const url = `${BRAND.url}${intlProductPath(lang, product.slug)}`;
  const specs = [
    [t.product.fit, product.fit ? FIT_LABEL[product.fit]?.[lang] : ""],
    [t.product.fabric, intlFabric(product, lang)],
    [t.product.weight, intlWeight(product)],
    [t.product.care, t.product.careText],
  ].filter(([, value]) => value);
  return (
    <IntlLayout lang={lang}>
      <article className="container-x intl-product">
        <div className="intl-photos">
          <div className="intl-photo-main">
            <SmartImg
              key={photos[photo]}
              src={photos[photo]}
              widths={GALLERY_WIDTHS}
              sizes={GALLERY_SIZES}
              alt={photo ? `${name}, ${t.product.photo} ${photo + 1}` : name}
              loading="eager"
              fetchPriority="high"
            />
          </div>
          {photos.length > 1 && (
            <div className="intl-thumbs">
              {photos.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  aria-label={`${t.product.photo} ${i + 1}`}
                  aria-pressed={i === photo}
                  onClick={() => setPhoto(i)}
                >
                  <SmartImg src={src} widths={THUMB_WIDTHS} sizes="72px" alt="" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="intl-info">
          <h1>{name.replace(/-(?=\d)/g, "\u2011")}</h1>
          <IntlPrice rsd={Number(product.retail)} lang={lang} />
          {sizes.length > 0 && (
            <fieldset className="intl-sizes">
              <legend>{t.product.sizes}</legend>
              <div>
                {sizes.map((s) => (
                  <button
                    key={s.size}
                    type="button"
                    disabled={!s.available}
                    aria-pressed={size === s.size}
                    onClick={() => setSize(size === s.size ? null : s.size)}
                  >
                    {s.size}
                  </button>
                ))}
              </div>
              <p>{t.product.sizesNote}</p>
            </fieldset>
          )}
          <a
            className="btn-primary intl-order"
            href={whatsappLink(t.product.message(name, size, url))}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle aria-hidden="true" />
            {t.product.order}
          </a>
          <p className="intl-note">
            {size ? null : `${t.product.pick} `}
            {t.product.orderNote}
          </p>
          <a href={`/proizvod/${product.slug}`} hrefLang="sr" className="intl-link">
            {t.product.serbia}
          </a>
          <div className="intl-desc">
            {intlDescription(product, lang).map((p) => <p key={p}>{p}</p>)}
          </div>
          <dl className="intl-specs">
            {specs.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </article>
      {similar.length > 0 && (
        <section className="container-x intl-section">
          <h2>{t.product.similar}</h2>
          <div className="intl-grid">
            {similar.map((p) => <IntlCard key={p.id} product={p} lang={lang} />)}
          </div>
        </section>
      )}
    </IntlLayout>
  );
}

export function IntlHelp({ lang }: { lang: Lang }) {
  const t = INTL_TEXT[lang];
  const h = t.help;
  return (
    <IntlLayout lang={lang}>
      <div className="container-x intl-section intl-help">
        <header>
          <h1>{h.title}</h1>
          <p className="intl-lead">{h.lead}</p>
        </header>
        <section>
          <h2>{h.sizeTitle}</h2>
          <div>
            <p>{h.sizeText}</p>
            <p>{h.length}</p>
            <p>{h.sizeAsk}</p>
          </div>
        </section>
        <section>
          <h2>{h.fitTitle}</h2>
          <Fits lang={lang} fits={["Regular Slim", "Relaxed", "Bootcut", "Cropped", "Slim"]} />
        </section>
        <section>
          <h2>{h.orderTitle}</h2>
          <div>
            <h3>{h.abroadTitle}</h3>
            <p>{h.abroad}</p>
            <a
              href={whatsappLink(h.abroadMessage)}
              className="btn-primary"
              target="_blank"
              rel="noopener noreferrer"
            >
              {h.abroadCta}
            </a>
            <h3>{h.serbiaTitle}</h3>
            <p>{h.serbia}</p>
            <a href="/katalog" hrefLang="sr" className="btn-outline">{h.serbiaCta}</a>
          </div>
        </section>
        <section>
          <h2>{h.faqTitle}</h2>
          <div>
            {t.faq.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>
        <section>
          <h2>{h.contactTitle}</h2>
          <div>
            <p>
              <a href={BRAND.whatsapp} className="intl-link">WhatsApp, Viber: {BRAND.phoneLabel}</a>
            </p>
            <p>
              <a href={`mailto:${BRAND.email}`} className="intl-link">{BRAND.email}</a>
            </p>
          </div>
        </section>
      </div>
    </IntlLayout>
  );
}

/** Nemačka strana za brendove i trgovce (engleska je starija: /en/manufacturing). */
export function GermanProduction() {
  const mail = `mailto:${BRAND.email}?subject=${encodeURIComponent("EXIT Denim: Anfrage Produktion")}`;
  return (
    <IntlLayout lang="de">
      <div className="container-x intl-section intl-help">
        <header>
          <h1>Jeans-Produktion in Serbien, auch unter deiner Marke</h1>
          <p className="intl-lead">
            EXIT Denim gibt es seit {BRAND.foundedYear}. In {BRAND.city} fertigen wir Jeans und Hosen
            für die eigene Marke, für andere Labels und für Händler.
          </p>
          <div className="intl-actions">
            <a href={mail} className="btn-primary">Kollektion besprechen</a>
            <a href={BRAND.whatsapp} className="btn-outline" target="_blank" rel="noopener noreferrer">
              WhatsApp
            </a>
          </div>
        </header>
        <section>
          <h2>Der Betrieb</h2>
          <div>
            <p>
              Die Firma {BRAND.legalName} beschäftigt 35 Menschen und fertigt im Schnitt rund 5.000
              Jeans im Monat. Diese Zahl ist ein Durchschnitt und keine Zusage freier Kapazität für
              einen einzelnen Auftrag.
            </p>
            <p>Produktionsadresse: {BRAND.streetAddress}, {BRAND.city}, Serbien.</p>
          </div>
        </section>
        <section>
          <h2>Private Label</h2>
          <div>
            <p>
              Wir nähen Jeans und Hosen unter deinem Etikett. Aussehen, Details und Finish stimmen
              wir auf deine Kollektion ab. Schick uns dein Briefing, die geplanten Modelle und die
              ungefähren Mengen.
            </p>
            <p>
              Mindestmengen, Preise und Liefertermine bestätigen wir direkt, bevor die
              Zusammenarbeit beginnt.
            </p>
          </div>
        </section>
        <section>
          <h2>Finish</h2>
          <div>
            <p>
              Für die Bearbeitung setzen wir Lasertechnik des spanischen Herstellers Jeanologia ein.
              Welche Verfahren zum Einsatz kommen, hängt von Kollektion und Modell ab.
            </p>
          </div>
        </section>
        <section>
          <h2>Export</h2>
          <div>
            <p>
              Wir exportieren vor allem in die Länder der Europäischen Union und des ehemaligen
              Jugoslawien. Lieferbedingungen für Geschäftskunden vereinbaren wir einzeln; Angebote
              aus dem serbischen Onlineshop gelten dafür nicht automatisch.
            </p>
            <p>Fragen zu Zertifikaten für deine Kollektion beantworten wir gern per E-Mail.</p>
          </div>
        </section>
        <section>
          <h2>Kontakt</h2>
          <div>
            <p><a href={mail} className="intl-link">{BRAND.email}</a></p>
            <p>
              <a href={BRAND.whatsapp} className="intl-link">WhatsApp, Viber: {BRAND.phoneLabel}</a>
            </p>
          </div>
        </section>
      </div>
    </IntlLayout>
  );
}
