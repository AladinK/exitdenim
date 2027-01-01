import { Phone } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ChoiceSheet } from "@/components/ChoiceSheet";
import { promptEvent } from "@/lib/analytics";
import { BRAND } from "@/lib/brand";
import { phoneHref, whatsappHref } from "@/lib/contact";
import { closePrompt, markPrompt, mayPrompt, onLeaving } from "@/lib/prompts";

/** Bez dodira, kucanja i skrola: kupac je stao. */
const IDLE_MS = 45_000;
/** Posle drugog neuspelog slanja obrasca. */
const FAILS = 2;

/**
 * Pomoć na kasi: najviše kupaca odustane baš ovde. Otvara se kad kupac stane, kad mu slanje dvaput
 * ne prođe ili kad na računaru krene da zatvori stranu. Poruka je već popunjena korpom i onim što
 * je upisao; šalje je kupac sam.
 */
export default function CheckoutHelp({
  message,
  fails,
  paused,
}: {
  message: string;
  fails: number;
  /** Porudžbina se šalje, ili je rezervni put već na ekranu. */
  paused: boolean;
}) {
  const [open, setOpen] = useState(false);
  const off = useRef(paused);
  off.current = paused;
  const show = useRef(() => {});
  show.current = () => {
    if (off.current || document.visibilityState !== "visible") return;
    if (document.querySelector('.exit-window, .exit-cart-drawer[aria-hidden="false"]')) return;
    if (!mayPrompt("kasa")) return;
    markPrompt("kasa");
    setOpen(true);
    promptEvent("kasa", "shown");
  };

  useEffect(() => {
    let last = Date.now();
    const touch = () => {
      last = Date.now();
    };
    const events = ["pointerdown", "pointermove", "keydown", "scroll", "visibilitychange"] as const;
    events.forEach((e) => document.addEventListener(e, touch, { passive: true }));
    const t = window.setInterval(() => {
      if (Date.now() - last >= IDLE_MS) show.current();
    }, 1000);
    const offLeaving = onLeaving(() => show.current());
    return () => {
      events.forEach((e) => document.removeEventListener(e, touch));
      window.clearInterval(t);
      offLeaving();
    };
  }, []);
  useEffect(() => {
    if (fails < FAILS) return;
    // Prvo se vidi koje polje fali, pa tek onda ponuda za pomoć.
    const t = window.setTimeout(() => show.current(), 1500);
    return () => window.clearTimeout(t);
  }, [fails]);

  const close = () => {
    setOpen(false);
    closePrompt();
    promptEvent("kasa", "no");
  };
  const use = () => {
    setOpen(false);
    closePrompt();
    promptEvent("kasa", "yes");
  };
  return (
    <ChoiceSheet open={open} title="Lakše vam je porukom ili pozivom?" onClose={close}>
      <p className="exit-choice-lead">
        Poruka je već popunjena modelima, brojevima i podacima koje ste upisali. Samo je pošaljite, a
        mi potvrđujemo porudžbinu. Plaćate isto, kuriru kad paket stigne.
      </p>
      <a
        className="exit-cta"
        href={whatsappHref(message)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={use}
      >
        Pošalji na WhatsApp
      </a>
      <a className="exit-prompt-second" href={phoneHref} onClick={use}>
        <Phone aria-hidden="true" /> Pozovite {BRAND.phoneLabel}
      </a>
      <button type="button" className="exit-deal-no" onClick={close}>
        Nastaviću ovde
      </button>
    </ChoiceSheet>
  );
}
