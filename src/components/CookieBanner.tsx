import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { STORAGE_KEY, isConsentRequiredRegion, loadGoogleAds, saveConsent, updateConsent } from "@/lib/google-ads";
import { langOf } from "@/lib/intl";
import { useLeave } from "@/hooks/useLeave";
import { Button } from "@/components/ui/button";

const SR = {
  label: "Podešavanja kolačića",
  text: "Koristimo Google Ads kolačiće da merimo porudžbine sa oglasa i prikazujemo relevantnije oglase. Izbor možete promeniti bilo kad.",
  more: "Više o privatnosti",
  yes: "Prihvati",
  no: "Odbij",
};

export function CookieBanner() {
  const [open, setOpen] = useState(false);
  const { shown, closing } = useLeave(open);
  const lang = useRouterState({ select: (s) => langOf(s.location.pathname) });
  // Engleski i nemački tekst se učitava tek kad ga obaveštenje na tim stranama zatreba.
  const [intl, setIntl] = useState<{ lang: string; text: typeof SR } | null>(null);
  useEffect(() => {
    if (!open || lang === "sr") return;
    let current = true;
    void import("@/lib/intl-text").then(({ INTL_TEXT }) => {
      if (current) setIntl({ lang, text: INTL_TEXT[lang].cookies });
    });
    return () => { current = false; };
  }, [open, lang]);
  const t = lang === "sr" ? SR : intl?.lang === lang ? intl.text : null;

  useEffect(() => {
    void loadGoogleAds();
    if (localStorage.getItem(STORAGE_KEY) === null) {
      void isConsentRequiredRegion().then((req) => {
        if (req && localStorage.getItem(STORAGE_KEY) === null) setOpen(true);
      });
    }
    const openSettings = () => setOpen(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && (e.newValue === "granted" || e.newValue === "denied")) {
        updateConsent(e.newValue);
        if (e.newValue === "granted") void loadGoogleAds();
      }
    };
    window.addEventListener("exit-cookie-settings", openSettings);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("exit-cookie-settings", openSettings);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  if (!shown || !t) return null;
  const choose = (d: "granted" | "denied") => { saveConsent(d); setOpen(false); };

  return (
    <div role="dialog" aria-label={t.label} data-closing={closing || undefined} className="exit-cookie-banner fixed left-3 right-3 md:right-auto bottom-3 z-[60] max-w-sm rounded-lg border border-border bg-background p-4 text-foreground">
      <p className="text-sm">
        {t.text}{" "}
        <Link to="/privatnost" className="underline">{t.more}</Link>
      </p>
      <div className="mt-3 flex gap-2">
        <Button className="flex-1 h-10" onClick={() => choose("granted")}>{t.yes}</Button>
        <Button variant="outline" className="flex-1 h-10" onClick={() => choose("denied")}>{t.no}</Button>
      </div>
    </div>
  );
}

export function openCookieSettings() {
  window.dispatchEvent(new Event("exit-cookie-settings"));
}
