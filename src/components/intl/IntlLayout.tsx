import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { PullZipper } from "@/components/PullZipper";
import { Logo } from "@/components/Logo";
import { LangSwitch } from "@/components/LangSwitch";
import { openCookieSettings } from "@/components/CookieBanner";
import { BRAND } from "@/lib/brand";
import { INTL_PATHS, type IntlPage, type Lang } from "@/lib/intl";
import { INTL_TEXT } from "@/lib/intl-text";

/** Okvir engleske i nemačke prodavnice: svoje zaglavlje i podnožje, bez srpske korpe i menija. */
export function IntlLayout({ lang, children }: { lang: Lang; children: ReactNode }) {
  const t = INTL_TEXT[lang];
  const to = INTL_PATHS[lang];
  const nav = (["shop", "help", "production"] as const satisfies readonly IntlPage[]).map((page) => (
    <Link key={page} to={to[page] as string} activeProps={{ "aria-current": "page" }}>
      {t.nav[page]}
    </Link>
  ));
  return (
    <div className="storefront intl min-h-screen flex flex-col" lang={lang}>
      <a href="#main-content" className="intl-skip">{t.skip}</a>
      <header className="intl-header">
        <div className="container-x intl-header-row">
          <Link to={to.home as string} aria-label="EXIT Denim"><Logo /></Link>
          <nav className="intl-nav" aria-label="EXIT Denim">{nav}</nav>
          <LangSwitch label={t.language} />
        </div>
      </header>
      <PullZipper>
        <main id="main-content" className="flex-1">{children}</main>
      </PullZipper>
      <footer className="intl-footer">
        <div className="container-x intl-footer-grid">
          <div>
            <Logo />
            <p>{t.footer.line}</p>
          </div>
          <nav aria-label={t.footer.line}>
            {nav}
            <a href="/uslovi-kupovine" hrefLang="sr">{t.footer.terms}</a>
            <a href="/privatnost" hrefLang="sr">{t.footer.privacy}</a>
            <button type="button" onClick={openCookieSettings}>{t.cookies.label}</button>
          </nav>
          <address>
            <strong>{t.footer.company}</strong>
            {BRAND.name}, {BRAND.legalName}
            <br />
            {BRAND.streetAddress}, {BRAND.city}, {t.footer.country}
            <br />
            {t.footer.taxId}: {BRAND.taxId}
            <br />
            {t.footer.reg}: {BRAND.registrationId}
            <br />
            <a href={`mailto:${BRAND.email}`}>{BRAND.email}</a>
            <br />
            <a href={BRAND.whatsapp}>WhatsApp, Viber: {BRAND.phoneLabel}</a>
          </address>
        </div>
      </footer>
    </div>
  );
}
