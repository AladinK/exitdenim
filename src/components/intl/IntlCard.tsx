import { Link } from "@tanstack/react-router";
import { SmartImg } from "@/components/SmartImg";
import { CARD_SIZES, CARD_WIDTHS } from "@/lib/image-urls";
import { euroHint, intlProductPath, rsdLabel, type Lang } from "@/lib/intl";
import { FIT_LABEL, availableSizes, intlName } from "@/lib/intl-products";
import { INTL_TEXT } from "@/lib/intl-text";
import type { ProductWithStock } from "@/lib/products.functions";

export function IntlPrice({ rsd, lang }: { rsd: number; lang: Lang }) {
  const euro = euroHint(rsd);
  return (
    <span className="intl-price">
      <strong>{rsdLabel(rsd, lang)}</strong>{" "}
      <span>
        {INTL_TEXT[lang].product.about} {lang === "en" ? `€${euro}` : `${euro} €`}
      </span>
    </span>
  );
}

export function IntlCard({ product, lang }: { product: ProductWithStock; lang: Lang }) {
  const t = INTL_TEXT[lang];
  const sizes = availableSizes(product.stock as Record<string, number>);
  const soldOut = sizes.length > 0 && !sizes.some((s) => s.available);
  const name = intlName(product, lang);
  return (
    <Link to={intlProductPath(lang, product.slug) as string} className="intl-card">
      <span className="intl-card-photo">
        <SmartImg src={product.image_url} widths={CARD_WIDTHS} sizes={CARD_SIZES} alt={name} />
      </span>
      <span className="intl-card-name">{name.replace(/-(?=\d)/g, "\u2011")}</span>
      <IntlPrice rsd={Number(product.retail)} lang={lang} />
      <span className="intl-card-meta">
        {soldOut ? t.shop.soldOut : product.fit ? FIT_LABEL[product.fit]?.[lang] : null}
      </span>
    </Link>
  );
}
