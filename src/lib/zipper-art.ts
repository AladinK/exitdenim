/**
 * Rajsferšlus preko cele širine ekrana, nacrtan na platnu (vlasnik, 24. 12. 2026). Koristi ga samo
 * povlačenje kataloga nadole (PullZipper) i učitava se odvojeno, posle strane. Bez biblioteka i slika.
 */
type Ctx = CanvasRenderingContext2D;
type Tile = HTMLCanvasElement & { pat?: CanvasPattern };
export type ZipperFrame = { state: "idle" | "pull" | "load" | "done"; p: number; t: number; load: number; out: number };

const TAU = Math.PI * 2;
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);
const BRASS = ["#6d4a17", "#c8963e", "#f7dc97", "#b07b2c", "#5d3d12"];
const RAW = [[13, 21, 42], [70, 90, 132]];

const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
};
const sheet = (w: number, h: number, dpr: number, draw: (x: Ctx) => void) => {
  const c = canvas(w * dpr, h * dpr);
  const x = c.getContext("2d")!;
  x.scale(dpr, dpr);
  draw(x);
  return c;
};
/** Keper: dijagonalne niti, tamna osnova i svetla potka, sa zadebljanjima u pređi. */
const twill = (dark: number[], light: number[], seed: number): Tile => {
  const size = 256;
  const c = canvas(size, size);
  const x = c.getContext("2d")!;
  const img = x.createImageData(size, size);
  const r = rng(seed);
  const col = Array.from({ length: size }, r);
  const row = Array.from({ length: size }, r);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const thread = (i + j * 2) & 7;
      const k = clamp((thread < 2 ? 0.62 : thread < 4 ? 0.3 : 0.08) + (col[i] - 0.5) * 0.26 + (row[j] - 0.5) * 0.1 + (r() - 0.5) * 0.2);
      const o = (j * size + i) * 4;
      for (let q = 0; q < 3; q++) img.data[o + q] = mix(dark[q], light[q], k);
      img.data[o + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  return c;
};
const metal = (x: Ctx, a: number, b: number, c: number, d: number, tones: string[]) => {
  const g = x.createLinearGradient(a, b, c, d);
  [0, 0.25, 0.45, 0.72, 1].forEach((p, i) => g.addColorStop(p, tones[i]));
  return g;
};
const shade = (x: Ctx, y0: number, y1: number, a0: number, a1: number, w: number) => {
  const g = x.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, `rgba(4,8,18,${a0})`);
  g.addColorStop(1, `rgba(4,8,18,${a1})`);
  x.fillStyle = g;
  x.fillRect(0, y0, w, y1 - y0);
};

/** Pripremi delove za širinu w; vraća crtanje jednog kadra visine h. */
export function createZipper(dpr: number) {
  const cloth = (x: Ctx, tile: Tile, dx: number, dy: number, w: number, y0: number, y1: number) => {
    if (y1 <= y0) return;
    const n = 256 / dpr;
    tile.pat ??= x.createPattern(tile, "repeat")!;
    x.save();
    x.beginPath();
    x.rect(0, y0, w, y1 - y0);
    x.clip();
    x.translate((((dx % n) + n) % n) - n, (((dy % n) + n) % n) - n);
    x.scale(1 / dpr, 1 / dpr);
    x.fillStyle = tile.pat;
    x.fillRect(0, (y0 - n) * dpr, (w + 2 * n) * dpr, (y1 - y0 + 3 * n) * dpr);
    x.restore();
  };
  const tile = twill(RAW[0], RAW[1], 23);
  const lining = twill([98, 133, 0], [158, 201, 42], 3); // EXIT zelena (vlasnik, 24. 12. 2026)
  const tooth = sheet(16, 20, dpr, (x) => {
    x.fillStyle = 'rgba(0,0,0,.35)';
    x.beginPath();
    x.roundRect(3.4, 2.6, 7, 16, 2.4);
    x.fill();
    x.fillStyle = metal(x, 3, 0, 10, 0, BRASS);
    x.beginPath();
    x.roundRect(3, 1, 6.6, 16, 2.2);
    x.fill();
    x.fillStyle = 'rgba(255,240,196,.75)';
    x.fillRect(4.6, 2.4, 1.5, 11);
    x.fillStyle = 'rgba(70,44,10,.7)';
    x.beginPath();
    x.ellipse(6.4, 4.8, 1.5, 1.9, 0, 0, TAU);
    x.fill();
  });
  const slider = sheet(80, 60, dpr, (x) => {
    x.translate(6, 6);
    x.fillStyle = 'rgba(0,0,0,.4)';
    x.beginPath();
    x.roundRect(3, 5, 58, 44, 14);
    x.fill();
    x.fillStyle = metal(x, 0, 0, 0, 46, BRASS);
    x.beginPath();
    x.moveTo(12, 0);
    x.quadraticCurveTo(34, 5, 56, 8);
    x.quadraticCurveTo(62, 23, 56, 38);
    x.quadraticCurveTo(34, 41, 12, 46);
    x.quadraticCurveTo(-2, 40, 0, 23);
    x.quadraticCurveTo(-2, 6, 12, 0);
    x.fill();
    x.strokeStyle = 'rgba(255,238,190,.75)';
    x.lineWidth = 1.3;
    x.stroke();
    x.fillStyle = metal(x, 0, 14, 0, 32, BRASS);
    x.strokeStyle = 'rgba(70,44,10,.6)';
    x.beginPath();
    x.roundRect(14, 15, 32, 16, 7);
    x.fill();
    x.stroke();
  });
  const tab = sheet(74, 34, dpr, (x) => {
    x.translate(4, 4);
    x.fillStyle = 'rgba(0,0,0,.4)';
    x.beginPath();
    x.roundRect(2, 4, 62, 22, 9);
    x.fill();
    x.fillStyle = metal(x, 0, 0, 0, 24, BRASS);
    x.beginPath();
    x.roundRect(0, 0, 64, 23, 10);
    x.roundRect(6, 7, 9, 9, 4.5);
    x.fill('evenodd');
    x.strokeStyle = 'rgba(255,238,190,.7)';
    x.lineWidth = 1.1;
    x.stroke();
    x.fillStyle = 'rgba(74,46,10,.85)';
    x.font = '800 12px "Archivo",system-ui,sans-serif';
    x.fillText('EXIT', 24, 16);
  });
  let angle = 0;
  let spin = 0;
  let lastX = 0;
  let from = 0;

  return (x: Ctx, w: number, h: number, s: ZipperFrame) => {
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.save();
    x.beginPath();
    x.rect(0, 0, w, h + 1);
    x.clip();
    // Klizač: prati povlačenje, pa šeta levo-desno, a na kraju zakopča do kraja.
    const pulled = smooth(clamp(s.p)) * (w * 0.78) + 20;
    const walk = w * (0.5 + 0.3 * Math.cos(s.t * 3.1));
    let sx = mix(pulled, walk, s.load * 1);
    if (s.state === 'done') sx = mix(from, -50, smooth(s.out));
    else from = sx;
    if (s.state === 'idle' && s.out === 1) sx = -50;
    const vel = sx - lastX;
    lastX = sx;
    spin += (clamp(-vel * 0.05, -1.1, 1.1) - angle) * 0.16;
    spin *= 0.86;
    angle += spin;

    const mid = h * 0.5;
    const open = Math.min(h * 0.62, 84) / 2;
    const reach = Math.min(w * 0.34, 260);
    const half = (px: number) => (px >= sx ? 0 : open * smooth(clamp((sx - px) / reach)));
    const start = -20;
    const edge = (dir: number) => {
      x.beginPath();
      x.moveTo(start, dir < 0 ? -10 : h + 10);
      for (let px = start; px <= w + 20; px += 10) x.lineTo(px, mid + dir * (half(px) + 5));
      x.lineTo(w + 20, dir < 0 ? -10 : h + 10);
      x.closePath();
    };
    cloth(x, lining, 0, 0, w, 0, h);
    shade(x, mid - open, mid + open * 0.6, 0.62, 0.08, w);
    for (const dir of [-1, 1]) {
      x.save();
      edge(dir);
      x.save();
      x.shadowColor = 'rgba(0,0,0,.55)';
      x.shadowBlur = 12;
      x.shadowOffsetY = dir < 0 ? 6 : 0;
      x.fillStyle = '#0d1730';
      x.fill();
      x.restore();
      x.clip();
      cloth(x, tile, 0, dir < 0 ? h * 0.5 : -h * 0.5, w, 0, h);
      x.restore();
      // Traka rajsferšlusa, pa dva reda oker konca.
      const line = (off: number) => {
        x.beginPath();
        for (let px = start; px <= w + 20; px += 10) x.lineTo(px, mid + dir * (half(px) + off));
        x.stroke();
      };
      x.strokeStyle = '#0a1020';
      x.lineWidth = 17;
      line(14);
      x.strokeStyle = 'rgba(140,160,205,.25)';
      x.lineWidth = 1;
      line(22.5);
      x.strokeStyle = '#d99a3a';
      x.lineWidth = 2;
      x.setLineDash([9, 4.5]);
      line(29);
      line(37);
      x.setLineDash([]);
    }
    const step = 9;
    for (let i = 0, px = 2; px < w + step; i++, px += step / 2) {
      const dir = i & 1 ? 1 : -1;
      const g = half(px);
      const tilt = (half(px + 4) - half(px - 4)) / 8;
      x.save();
      x.translate(px, mid + dir * (g + (g ? 3 : 1.5)));
      x.rotate(dir * tilt * 0.9);
      if (dir > 0) x.scale(1, -1);
      x.drawImage(tooth, -6.4, -10, 16, 20);
      x.restore();
    }
    if (sx > -48) {
      x.save();
      x.translate(sx, mid);
      x.drawImage(slider, -34, -29, 80, 60);
      x.translate(-2, 0);
      x.rotate(Math.PI * 0.5 + angle);
      x.drawImage(tab, -14, -15.5, 74, 34);
      x.restore();
    }
    // Senka koju strana baca na rajsferšlus ispod sebe.
    shade(x, h - 12, h + 1, 0, 0.34, w);
    x.restore();
  };
}
