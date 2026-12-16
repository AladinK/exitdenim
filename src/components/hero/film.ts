// Film koji se pomera skrolom („do jaja“, vlasnik 15. 12. 2026): kadrovi iz našeg snimka laserske
// obrade crtaju se na platnu prema tome dokle je kupac skrolovao. Kadrovi su obične slike, a ne
// video: pomeranje videa unazad i unapred na telefonima zapinje, a slika se crta odmah.
// Film je niz klipova: klip sa mnogo kadrova (snimak) ili sa jednim (fotografija). Između dva
// klipa je pretapanje. Učitavanje ide od grubog ka finom (svaki 16. kadar, pa 8, 4, 2, 1), pa film
// radi čim stignu prvi kadrovi; između dva susedna kadra platno ih pretapa, da se dim ne trza.

export type Clip = {
  /** Broj kadrova; 1 znači fotografija. */
  count: number;
  url: (index: number) => string;
  /** Deo napretka (0–1) u kome klip teče. Između `to` jednog i `from` sledećeg je pretapanje. */
  from: number;
  to: number;
  /** Lagano približavanje dok klip teče: razmera na početku i na kraju (za fotografiju). */
  zoom?: readonly [number, number];
};

export type FilmOptions = {
  /** Visoka sekcija po kojoj se skroluje; unutra je lepljiva scena sa platnom. */
  track: HTMLElement;
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  clips: Clip[];
  /** Javlja napredak filma (0–1), već ublažen. */
  onProgress: (progress: number) => void;
  /** false: kadar tačno prati skrol, bez dokližavanja (kupac je tražio manje pokreta). */
  smooth?: boolean;
};

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/** Redosled učitavanja jednog klipa: prvo retki kadrovi preko celog klipa, pa sve gušće. */
export function loadOrder(count: number): number[] {
  const order: number[] = [];
  const seen = new Set<number>();
  const take = (i: number) => {
    if (i >= 0 && i < count && !seen.has(i)) {
      seen.add(i);
      order.push(i);
    }
  };
  take(0);
  for (let step = 16; step >= 1; step = Math.floor(step / 2)) {
    for (let i = 0; i < count; i += step) take(i);
    take(count - 1);
  }
  return order;
}

/**
 * Redosled učitavanja celog filma: grubi prolaz kroz svaki klip (da svaki deo filma odmah ima
 * šta da pokaže), pa ostatak redom.
 */
export function filmQueue(clips: Pick<Clip, "count">[]): [clip: number, frame: number][] {
  const coarse: [number, number][] = [];
  const fine: [number, number][] = [];
  clips.forEach((clip, c) => {
    const order = loadOrder(clip.count);
    const first = Math.min(order.length, Math.ceil(clip.count / 8) + 1);
    order.forEach((frame, i) => (i < first ? coarse : fine).push([c, frame]));
  });
  return [...coarse, ...fine];
}

/** Koji klip se vidi za napredak `p` i koliko je odmakao; u pretapanju i sledeći klip. */
export function clipAt(clips: Pick<Clip, "from" | "to">[], p: number) {
  let k = 0;
  for (let i = 0; i < clips.length; i++) if (p >= clips[i].to && i < clips.length - 1) k = i + 1;
  // `k` je prvi klip koji još nije završen. U pretapanju se vidi prethodni, a ovaj se pojavljuje.
  const clip = clips[k];
  if (p < clip.from && k > 0) {
    const prev = clips[k - 1];
    const mix = clamp((p - prev.to) / (clip.from - prev.to));
    return { index: k - 1, local: 1, next: k, mix };
  }
  return { index: k, local: clamp((p - clip.from) / (clip.to - clip.from || 1)), next: -1, mix: 0 };
}

export function startFilm({ track, stage, canvas, clips, onProgress, smooth = true }: FilmOptions) {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return () => {};

  const images = clips.map((clip) => new Array<HTMLImageElement | undefined>(clip.count));
  const ready = clips.map((clip) => new Uint8Array(clip.count));
  let target = 0;
  let current = 0;
  let painted = "";
  let raf = 0;
  let alive = true;
  let dirty = true;

  const nearest = (c: number, i: number) => {
    const have = ready[c];
    if (have[i]) return i;
    for (let d = 1; d < have.length; d++) {
      if (i - d >= 0 && have[i - d]) return i - d;
      if (i + d < have.length && have[i + d]) return i + d;
    }
    return -1;
  };

  const cover = (img: HTMLImageElement, zoom = 1) => {
    const cw = canvas.width;
    const ch = canvas.height;
    const scale = Math.max(cw / img.naturalWidth, ch / img.naturalHeight) * zoom;
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
  };

  /** Crta klip `c` na mestu `local` (0–1); vraća false kad još nema nijedan kadar. */
  const drawClip = (c: number, local: number, alpha: number) => {
    const clip = clips[c];
    const f = local * (clip.count - 1);
    const i0 = Math.min(clip.count - 1, Math.floor(f));
    const a = nearest(c, i0);
    const first = a < 0 ? undefined : images[c][a];
    if (!first) return false;
    const zoom = clip.zoom ? clip.zoom[0] + (clip.zoom[1] - clip.zoom[0]) * local : 1;
    ctx.globalAlpha = alpha;
    cover(first, zoom);
    const mix = f - i0;
    const next = images[c][i0 + 1];
    if (a === i0 && mix > 0.03 && next && ready[c][i0 + 1]) {
      ctx.globalAlpha = alpha * mix;
      cover(next, zoom);
    }
    ctx.globalAlpha = 1;
    return true;
  };

  const paint = () => {
    const at = clipAt(clips, current);
    if (!drawClip(at.index, at.local, 1)) return;
    if (at.next >= 0 && at.mix > 0) drawClip(at.next, 0, at.mix);
    if (!canvas.dataset.drawn) canvas.dataset.drawn = "1";
  };

  const tick = () => {
    raf = 0;
    if (!alive) return;
    const delta = target - current;
    current = !smooth || Math.abs(delta) < 0.0004 ? target : current + delta * 0.14;
    const key = current.toFixed(4);
    if (dirty || key !== painted) {
      painted = key;
      dirty = false;
      paint();
    }
    onProgress(current);
    if (current !== target) raf = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (!raf && alive) raf = requestAnimationFrame(tick);
  };

  const measure = () => {
    const rect = track.getBoundingClientRect();
    const top = parseFloat(getComputedStyle(stage).top) || 0;
    const span = rect.height - stage.clientHeight;
    target = span > 0 ? clamp((top - rect.top) / span) : 0;
    wake();
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(stage.clientWidth * dpr));
    const h = Math.max(1, Math.round(stage.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    dirty = true;
    measure();
  };

  // Učitavanje: najviše šest slika odjednom.
  const queue = filmQueue(clips);
  let cursor = 0;
  const next = () => {
    if (!alive || cursor >= queue.length) return;
    const [c, index] = queue[cursor++];
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      images[c][index] = img;
      ready[c][index] = 1;
      dirty = true;
      wake();
      next();
    };
    img.onerror = next;
    img.src = clips[c].url(index);
  };
  for (let i = 0; i < 6; i++) next();

  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  window.addEventListener("scroll", measure, { passive: true });
  resize();

  return () => {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    observer.disconnect();
    window.removeEventListener("scroll", measure);
  };
}

/** Vidljivost natpisa za napredak `p`: pojavi se posle `from`, nestane pred `to`. */
export function captionState(p: number, from: number, to: number) {
  const span = to - from;
  const fade = Math.min(span * 0.3, 0.035);
  const head = from < 0 ? 1 : clamp((p - from) / fade);
  const tail = to > 1 ? 1 : clamp((to - p) / fade);
  const local = clamp((p - from) / span);
  return { opacity: Math.min(head, tail), shift: (1 - local) * 14 - 7 };
}
