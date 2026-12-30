import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useBackButton } from "@/components/fit/useBackButton";
import { useLeave } from "@/hooks/useLeave";

const FOCUSABLE =
  'button:not(:disabled), a[href], input:not(:disabled), [tabindex]:not([tabindex="-1"])';

/**
 * Prozor za merenje: isti izgled i pokret kao ChoiceSheet (na telefonu od dna, na računaru na
 * sredini), ali sa poljima za unos i koracima. Fokus ostaje unutra, strana ispod stoji, a „nazad“
 * na telefonu vraća korak ili zatvara prozor umesto da kupca odvede sa strane.
 */
export function Sheet({
  open,
  title,
  onBack,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  /** „Nazad“ na telefonu: korak unazad (`true`, prozor ostaje) ili zatvaranje (`false`). */
  onBack: () => boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const { shown, closing } = useLeave(open);
  const panel = useRef<HTMLDivElement>(null);
  const actions = useRef({ onBack, onClose });
  actions.current = { onBack, onClose };

  useBackButton(open, () => actions.current.onBack());

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const box = panel.current;
    box?.focus({ preventScroll: true });
    const root = document.documentElement;
    const before = { overflow: root.style.overflow, pad: root.style.paddingRight };
    const bar = window.innerWidth - root.clientWidth;
    root.style.overflow = "hidden";
    // Na računaru nestane klizač; razmak drži stranu na mestu.
    if (bar > 0) root.style.paddingRight = `${bar}px`;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return actions.current.onClose();
      if (e.key !== "Tab" || !box) return;
      const all = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.hidden);
      const last = all[all.length - 1];
      const at = document.activeElement;
      const out = !box.contains(at) || at === box;
      if (e.shiftKey ? out || at === all[0] : !box.contains(at) || at === last) {
        e.preventDefault();
        (e.shiftKey ? last : all[0])?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      root.style.overflow = before.overflow;
      root.style.paddingRight = before.pad;
      opener?.focus({ preventScroll: true });
    };
  }, [open]);

  if (!shown) return null;
  return createPortal(
    <div
      className="exit-window exit-choice exit-fit-sheet storefront"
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
          <button type="button" onClick={onClose} aria-label="Zatvori">
            <X aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
