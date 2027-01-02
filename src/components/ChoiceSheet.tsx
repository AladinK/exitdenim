import { X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { useLeave } from "@/hooks/useLeave";

/**
 * Prozor sa jednim izborom (broj, kroj, boja, redosled). Na telefonu dolazi od dna ekrana, gde je
 * palac; na računaru se otvara ispod dugmeta (`anchor`), a bez dugmeta na sredini. Fokus ulazi u
 * prozor i ostaje u njemu; zatvaraju ga Escape, dodir pored i X.
 */
export function ChoiceSheet({
  open,
  title,
  anchor,
  onClose,
  closeLabel = "Zatvori",
  children,
}: {
  open: boolean;
  title: string;
  anchor?: DOMRect | null;
  onClose: () => void;
  closeLabel?: string;
  children: ReactNode;
}) {
  const { shown, closing } = useLeave(open);
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const anchored = useRef(!!anchor);
  anchored.current = !!anchor;

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const box = panel.current;
    (box?.querySelector<HTMLElement>('[aria-pressed="true"]') ?? box)?.focus({
      preventScroll: true,
    });
    const phone = window.matchMedia("(max-width: 767px)").matches;
    const root = document.documentElement;
    const before = root.style.overflow;
    if (phone) root.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close.current();
      if (e.key !== "Tab" || !box) return;
      const all = [...box.querySelectorAll<HTMLElement>("button:not(:disabled), a[href]")];
      const last = all[all.length - 1];
      const at = document.activeElement;
      const out = !box.contains(at) || at === box;
      if (e.shiftKey ? out || at === all[0] : out || at === last) {
        e.preventDefault();
        (e.shiftKey ? last : all[0])?.focus();
      }
    };
    // Na računaru prozor ispod dugmeta se pri skrolu zatvara umesto da ostane u vazduhu. Prozor na
    // sredini ostaje: ponuda koja se sama otvori dok kupac skroluje nestajala je istog trenutka.
    const onScroll = () => close.current();
    document.addEventListener("keydown", onKey);
    if (!phone && anchored.current) window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
      root.style.overflow = before;
      opener?.focus({ preventScroll: true });
    };
  }, [open]);

  // Ispod dugmeta, a kad dole nema mesta, prozor se podigne tek toliko da se vidi ceo.
  useLayoutEffect(() => {
    const box = panel.current;
    if (!open || !box || !anchor) return;
    const y = Math.max(16, Math.min(anchor.bottom + 8, window.innerHeight - box.scrollHeight - 18));
    const x = Math.max(16, Math.min(anchor.left, window.innerWidth - box.offsetWidth - 16));
    box.style.setProperty("--x", `${Math.round(x)}px`);
    box.style.setProperty("--y", `${Math.round(y)}px`);
  }, [open, anchor]);

  if (!shown) return null;
  return (
    <div
      className="exit-window exit-choice"
      data-anchored={anchor ? true : undefined}
      data-closing={closing || undefined}
    >
      <div className="exit-window-shade exit-choice-shade" onClick={onClose} />
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="exit-window-sheet exit-choice-panel"
      >
        <div className="exit-choice-head">
          <h2>{title}</h2>
          <button type="button" onClick={onClose} aria-label={closeLabel}>
            <X aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
