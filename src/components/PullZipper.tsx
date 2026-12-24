import { useEffect, useRef, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { runPullRefresh } from "@/hooks/usePullRefresh";
import type { ZipperFrame } from "@/lib/zipper-art";

const TRIGGER = 118; // otvorena visina na kojoj puštanje pokreće osvežavanje
const HOLD = 132; // visina dok se osvežava
const MAX = 210; // više od ovoga ne popušta
const MIN_MS = 1200;

const SAY: Record<string, [string, string, string]> = {
  en: ["Refreshing", "Page refreshed", "Refresh failed"],
  de: ["Wird aktualisiert", "Seite aktualisiert", "Aktualisierung fehlgeschlagen"],
  sr: ["Osvežavam stranu", "Strana je osvežena", "Osvežavanje nije uspelo"],
};
/** Trake zalepljene za dno ekrana unutar strane: transform na strani bi ih odlepio. */
const PINNED = ".exit-sticky-cta, .exit-store-bar";

/**
 * Sve strane prodavnice na telefonu (vlasnik, 24. 12. 2026): povlačenje nadole sa vrha otkopčava
 * rajsferšlus i ponovo učitava podatke koje strana prikazuje. Samo na dodir; ne dira obično
 * skrolovanje, upisan tekst ni korpu. Dete je <main> strane, bez dodatnog okvira oko sadržaja.
 */
export function PullZipper({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const rootRef = useRef<HTMLDivElement>(null);
  const say = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !matchMedia("(pointer: coarse)").matches) return;
    const canvas = root.querySelector("canvas")!;
    const body = root.querySelector<HTMLElement>("main")!;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const s: ZipperFrame = { state: "idle", p: 0, t: 0, load: 0, out: 0 };
    let paint: ((x: CanvasRenderingContext2D, w: number, h: number, s: ZipperFrame) => void) | null = null;
    let loading = false;
    let dead = false;
    let ctx: CanvasRenderingContext2D | null = null;
    let w = 0;
    let pinned = false;
    let y = 0;
    let v = 0;
    let goal = 0;
    let raf = 0;
    let last = 0;
    let armed = false;
    let touch: { id: number; x: number; y: number; base: number; own: boolean } | null = null;

    const prepare = async () => {
      if (loading) return;
      loading = true;
      try {
        const { createZipper } = await import("@/lib/zipper-art");
        if (dead) return;
        paint = createZipper(Math.min(devicePixelRatio || 1, 2));
        ctx = canvas.getContext("2d", { alpha: false });
      } catch {
        loading = false;
      }
    };
    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      pinned = Boolean(body.querySelector(PINNED));
      canvas.style.top = getComputedStyle(body).paddingTop;
      if (root.clientWidth === w) return;
      w = root.clientWidth;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(MAX * dpr);
    };

    const frame = (now: number) => {
      const dt = Math.min(0.034, (now - last) / 1000) || 0.016;
      last = now;
      if (s.state === "pull") {
        y += (goal - y) * (1 - Math.exp(-dt * 38));
        v = 0;
      } else {
        // Opruga sa kritičnim prigušenjem: bez poskakivanja, isto na 60 i 120 Hz.
        const k = s.state === "idle" ? 15 : 19;
        const e = Math.exp(-k * dt);
        const d = y - goal;
        const q = (v + k * d) * dt;
        v = (v - k * q) * e;
        y = goal + (d + q) * e;
      }
      const busy = s.state === "load" && !still.matches;
      s.load += ((busy ? 1 : 0) - s.load) * (1 - Math.exp(-dt * 7));
      if (busy) s.t += dt;
      if (s.state === "done") {
        s.out = Math.min(1, s.out + dt / 0.42);
        if (s.out === 1) {
          s.state = "idle";
          goal = 0;
        }
      }
      s.p = y / TRIGGER;
      if (s.state === "idle" && Math.abs(y) < 0.3 && Math.abs(v) < 4) {
        y = v = s.load = s.out = raf = 0;
        body.style.transform = body.style.top = "";
        root.removeAttribute("data-open");
        return;
      }
      const h = Math.max(0, y);
      if (pinned) body.style.top = `${h.toFixed(1)}px`;
      else body.style.transform = `translate3d(0,${h.toFixed(2)}px,0)`;
      if (paint && ctx && h >= 0.5) paint(ctx, w, h, s);
      raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (raf) return;
      root.setAttribute("data-open", "");
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const begin = async () => {
      s.state = "load";
      s.t = s.out = 0;
      goal = HOLD;
      wake();
      const words = SAY[document.documentElement.lang.slice(0, 2)] ?? SAY.sr;
      if (say.current) say.current.textContent = words[0];
      const [fresh] = await Promise.all([
        Promise.all([queryClient.refetchQueries({ type: "active" }, { throwOnError: true }), runPullRefresh()]).then(
          () => true,
          () => false,
        ),
        new Promise((r) => setTimeout(r, MIN_MS)),
      ]);
      if (dead) return;
      if (say.current) say.current.textContent = fresh ? words[1] : words[2];
      s.state = "done";
      wake();
    };

    const start = (e: TouchEvent) => {
      if (e.touches.length !== 1 || scrollY > 0 || (e.target as Element).closest(".exit-window, input, select, textarea") || s.state === "load" || s.state === "done") {
        touch = null;
        return;
      }
      void prepare();
      const t = e.touches[0];
      touch = { id: t.identifier, x: t.clientX, y: t.clientY, base: 0, own: false };
    };
    const move = (e: TouchEvent) => {
      const t = touch && [...e.changedTouches].find((q) => q.identifier === touch!.id);
      if (!t || !touch) return;
      if (!touch.own) {
        const dx = Math.abs(t.clientX - touch.x);
        const dy = t.clientY - touch.y;
        if (dx < 6 && Math.abs(dy) < 6) return;
        if (scrollY > 0 || dy <= 0 || dx > dy || !paint) {
          touch = null; // obično skrolovanje ili pomeranje u stranu
          return;
        }
        size();
        touch.own = true;
        touch.y = t.clientY;
        touch.base = -Math.log(1 - Math.min(0.98, y / MAX)) * MAX * 1.15;
        s.state = "pull";
      }
      if (e.cancelable) e.preventDefault();
      const d = Math.max(0, touch.base + t.clientY - touch.y);
      goal = MAX * (1 - Math.exp(-d / (MAX * 1.15)));
      if (goal >= TRIGGER && !armed) navigator.vibrate?.(8);
      armed = goal >= TRIGGER;
      wake();
    };
    const end = (e: TouchEvent) => {
      const mine = touch && [...e.changedTouches].some((q) => q.identifier === touch!.id) ? touch : null;
      if (!mine) return;
      touch = null;
      if (!mine.own) return;
      if (e.type === "touchend" && goal >= TRIGGER) void begin();
      else {
        goal = 0;
        s.state = "idle";
        wake();
      }
      armed = false;
    };

    // Spreman pre prvog povlačenja, ali posle svega što kupac čeka.
    document.documentElement.dataset.pull = "";
    const soon = setTimeout(prepare, 1500);
    root.addEventListener("touchstart", start, { passive: true });
    root.addEventListener("touchmove", move, { passive: false });
    root.addEventListener("touchend", end);
    root.addEventListener("touchcancel", end);
    return () => {
      dead = true;
      clearTimeout(soon);
      delete document.documentElement.dataset.pull;
      cancelAnimationFrame(raf);
      body.style.transform = body.style.top = "";
      root.removeEventListener("touchstart", start);
      root.removeEventListener("touchmove", move);
      root.removeEventListener("touchend", end);
      root.removeEventListener("touchcancel", end);
    };
  }, [queryClient]);

  return (
    <div ref={rootRef} className="exit-pull">
      <canvas aria-hidden="true" />
      {children}
      <p ref={say} role="status" className="sr-only" />
    </div>
  );
}
