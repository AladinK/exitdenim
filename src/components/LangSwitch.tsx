import { useRouterState } from "@tanstack/react-router";
import { INTL_PATHS, alternatesFor, langOf } from "@/lib/intl";

const LANGS = [
  { code: "sr", label: "Srpski" },
  { code: "en", label: "English" },
  { code: "de", label: "Deutsch" },
] as const;

/** Izbor jezika: vodi na istu stranu na drugom jeziku, a ako prevoda nema, na početnu tog jezika. */
export function LangSwitch({ label = "Jezik", className = "" }: { label?: string; className?: string }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const current = langOf(path);
  const alt = alternatesFor(path);
  const home = { sr: "/", en: INTL_PATHS.en.home, de: INTL_PATHS.de.home };
  return (
    <nav aria-label={label} className={`exit-lang ${className}`.trim()}>
      {LANGS.map((l) => (
        // Običan link: jezik strane (html lang) i podnožje kreću iznova.
        <a
          key={l.code}
          href={alt?.[l.code] ?? home[l.code]}
          lang={l.code}
          hrefLang={l.code}
          title={l.label}
          aria-label={l.label}
          aria-current={current === l.code ? "true" : undefined}
        >
          {l.code.toUpperCase()}
        </a>
      ))}
    </nav>
  );
}
