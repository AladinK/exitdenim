import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react";

/** Dugme − ili +: dodir je jedan korak, držanje ubrzava. Tastatura radi preko click-a. */
export function useHold(step: () => void) {
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef(step);
  latest.current = step;
  const stop = () => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
  };
  useEffect(() => stop, []);
  const start = () => {
    stop();
    latest.current();
    let delay = 360;
    const tick = () => {
      latest.current();
      delay = Math.max(45, delay * 0.74);
      timer.current = window.setTimeout(tick, delay);
    };
    timer.current = window.setTimeout(tick, delay);
  };
  return {
    onPointerDown: (event: PointerEvent) => {
      if (event.button !== 0) return;
      event.preventDefault();
      start();
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onContextMenu: (event: MouseEvent) => event.preventDefault(),
    // Tastatura (Enter i razmak) šalje click bez pokazivača.
    onClick: (event: MouseEvent) => {
      if (event.detail === 0) latest.current();
    },
  };
}
