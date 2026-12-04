import type { Thighs, Tummy } from "@/lib/fit-advisor";

// Crtež za savetnik: figura kupca u farmerkama ovog modela, ispred isprekidane figure modela
// sa fotografija (195 cm). Visina, težina i građa menjaju figuru dok kupac pomera klizače, a
// kroj i boja su od modela koji gleda. Dužina nogavice na crtežu je ilustracija pravila vlasnika
// (pune dužine su za ~190 cm i više, Cropped za niže), ne mera: centimetri se nigde ne ispisuju.

const W = 110;
const H_BOX = 232;
const FLOOR = 226;
const CX = 58;

type Shape = { hip: number; knee: number; hem: number };
const FIT_SHAPE: Record<string, Shape> = {
  Slim: { hip: 0.2, knee: 6.3, hem: 4.9 },
  "Regular Slim": { hip: 0.9, knee: 7.6, hem: 6.0 },
  Relaxed: { hip: 1.8, knee: 9.2, hem: 9.0 },
  Bootcut: { hip: 0.9, knee: 7.2, hem: 10 },
  Flare: { hip: 0.9, knee: 7.0, hem: 12 },
  Cropped: { hip: 0.9, knee: 7.4, hem: 5.8 },
  Cargo: { hip: 2.0, knee: 9.4, hem: 8.2 },
};

/** Boja farmerki na crtežu po nazivu boje modela. */
function denimColor(color?: string | null) {
  const c = (color ?? "").toLowerCase();
  if (/crn|black/.test(c)) return "#2b2c30";
  if (/svetlo ?siv/.test(c)) return "#8b8e93";
  if (/siv|graf|gray|grey/.test(c)) return "#575a60";
  if (/nebo|svetlo ?plav|ledeno/.test(c)) return "#8eafd2";
  if (/srednje ?plav/.test(c)) return "#5a7eaa";
  if (/tamno ?plav|teget|navy|indigo/.test(c)) return "#2f4567";
  if (/bež|bez|beige|pesak|sand/.test(c)) return "#cdb48d";
  if (/masl|oliv/.test(c)) return "#6d6c43";
  if (/plav|blue/.test(c)) return "#4a6b98";
  return "#4a6b98";
}

type Figure = {
  height: number;
  weight: number;
  tummy: Tummy;
  thighs: Thighs;
  fit: string;
  /** cm: + nogavica duža od noge (nabira se), − kraća (vidi se članak). */
  hemOffset: number;
};

const p = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;

function geometry({ height: H, weight, tummy, thighs, fit, hemOffset }: Figure) {
  const k = H / 180;
  const bmi = weight / (H / 100) ** 2;
  const f = Math.max(0.8, Math.min(1.5, 1 + (bmi - 23) * 0.045));
  const thighMul = thighs === "jace" ? 1.12 : thighs === "uze" ? 0.92 : 1;
  const shape = FIT_SHAPE[fit] ?? FIT_SHAPE["Regular Slim"];
  const y = (fr: number) => FLOOR - fr * H;

  // Gornji deo tela.
  const shoulderHalf = 20.5 * k * (0.94 + 0.06 * f);
  const chestHalf = 16.2 * k * (0.82 + 0.18 * f);
  const bulge = tummy === "izrazen" ? 2.6 * k * f : tummy === "ravan" ? -0.8 * k : 0;
  const waistHalf = 13 * k * f + bulge;
  const hipHalf = 17 * k * (0.8 + 0.2 * f) * Math.sqrt(thighMul) + shape.hip;
  const neckHalf = 3.3 * k;

  const shirt = [
    `M ${p(CX - neckHalf, y(0.862))}`,
    `L ${p(CX - shoulderHalf, y(0.826))}`,
    `L ${p(CX - shoulderHalf - 3.2 * k, y(0.705))}`,
    `L ${p(CX - chestHalf + 0.4, y(0.712))}`,
    `Q ${p(CX - Math.max(chestHalf, waistHalf + 0.8), y(0.62))} ${p(CX - hipHalf - 0.6, y(0.532))}`,
    `L ${p(CX + hipHalf + 0.6, y(0.532))}`,
    `Q ${p(CX + Math.max(chestHalf, waistHalf + 0.8), y(0.62))} ${p(CX + chestHalf - 0.4, y(0.712))}`,
    `L ${p(CX + shoulderHalf + 3.2 * k, y(0.705))}`,
    `L ${p(CX + shoulderHalf, y(0.826))}`,
    `L ${p(CX + neckHalf, y(0.862))}`,
    "Z",
  ].join(" ");

  // Farmerke.
  const s = Math.sqrt(k) * (0.86 + 0.14 * f) * (thighs === "jace" ? 1.05 : 1);
  const kneeHalf = shape.knee * s;
  const idealHem = FLOOR - 3.4;
  const folds = hemOffset < 1.5 ? 0 : hemOffset < 4 ? 1 : hemOffset < 7.5 ? 2 : 3;
  const hemHalf = shape.hem * s + folds * 0.5;
  const kneeY = y(0.285);
  const hemY =
    hemOffset >= 0
      ? Math.min(FLOOR - 1, idealHem + Math.min(hemOffset, 2.6))
      : Math.max(kneeY + 18, idealHem + hemOffset);
  // Kolena skoro spojena, stopala malo razmaknuta (prirodan stav).
  const kneeC = 0.9 + kneeHalf;
  const hemC = Math.max(1.2 + hemHalf, 8.2 * k);
  const crotchY = y(0.462);
  const hipY = y(0.515);
  const waistY = y(0.575);

  const jeans = [
    `M ${p(CX - waistHalf - 0.8, waistY)}`,
    `Q ${p(CX - hipHalf - 0.4, y(0.55))} ${p(CX - hipHalf, hipY)}`,
    `L ${p(CX - kneeC - kneeHalf, kneeY)}`,
    `L ${p(CX - hemC - hemHalf, hemY)}`,
    `L ${p(CX - hemC + hemHalf, hemY)}`,
    `L ${p(CX - kneeC + kneeHalf, kneeY)}`,
    `L ${p(CX - 0.5, crotchY)}`,
    `L ${p(CX + 0.5, crotchY)}`,
    `L ${p(CX + kneeC - kneeHalf, kneeY)}`,
    `L ${p(CX + hemC - hemHalf, hemY)}`,
    `L ${p(CX + hemC + hemHalf, hemY)}`,
    `L ${p(CX + kneeC + kneeHalf, kneeY)}`,
    `L ${p(CX + hipHalf, hipY)}`,
    `Q ${p(CX + hipHalf + 0.4, y(0.55))} ${p(CX + waistHalf + 0.8, waistY)}`,
    "Z",
  ].join(" ");

  // Nabori kad je nogavica duža od noge.
  const foldLines: string[] = [];
  for (let i = 0; i < folds; i++) {
    const fy = hemY - 2.4 - i * 3.2;
    for (const side of [-1, 1]) {
      const c = CX + side * hemC;
      const half = hemHalf - 0.3;
      foldLines.push(
        `M ${p(c - half, fy)} Q ${p(c - half / 2, fy - 1.6)} ${p(c, fy)} Q ${p(c + half / 2, fy + 1.6)} ${p(c + half, fy)}`,
      );
    }
  }

  // Ruke: od rukava do šake, sa strane kukova.
  const armW = 5.2 * k * (0.85 + 0.15 * f);
  const arms = [-1, 1].map((side) => ({
    x1: CX + side * (shoulderHalf + 0.6 * k),
    y1: y(0.73),
    x2: CX + side * (hipHalf + 3 * k),
    y2: y(0.47),
    w: armW,
    hand: { cx: CX + side * (hipHalf + 3.1 * k), cy: y(0.445), r: 3 * k },
  }));

  const head = { cx: CX, cy: y(0.937), rx: 8.6 * k, ry: 10.9 * k };
  const neck = { x: CX - neckHalf, y: y(0.885), w: neckHalf * 2, h: y(0.855) - y(0.885) };
  const feet = [-1, 1].map((side) => CX + side * hemC);
  const ankle = hemY < idealHem - 0.4 ? { top: hemY, half: 2.9 * k } : null;

  return { shirt, jeans, foldLines, arms, head, neck, feet, ankle, k, top: y(1), hemC };
}

export function FitFigure({
  user,
  ghostHeight,
  fit,
  color,
  active,
  label,
}: {
  user: Figure;
  /** Visina modela sa fotografija; null kad je nemamo (tada bez isprekidane figure). */
  ghostHeight: number | null;
  fit: string;
  color?: string | null;
  /** Dok kupac ne pomeri klizač, figura je bleda. */
  active: boolean;
  label: string;
}) {
  const g = geometry(user);
  const ghost = ghostHeight
    ? geometry({
        height: ghostHeight,
        weight: 84,
        tummy: "prosecan",
        thighs: "prosecne",
        fit,
        hemOffset: 0,
      })
    : null;
  const jeansFill = denimColor(color);
  const body = "color-mix(in oklab, var(--foreground) 16%, var(--background))";
  const line = "var(--foreground)";

  return (
    <svg
      viewBox={`0 0 ${W} ${H_BOX}`}
      role="img"
      aria-label={label}
      className="exit-fit-figure block h-auto w-full"
      style={{ opacity: active ? 1 : 0.55 }}
    >
      {/* Pod i linije visine. */}
      <line x1="0" x2={W} y1={FLOOR} y2={FLOOR} stroke="var(--border)" strokeWidth="1" />
      {ghost && (
        <line
          x1="2"
          x2={CX - 12}
          y1={ghost.top}
          y2={ghost.top}
          stroke="var(--muted-foreground)"
          strokeWidth="0.6"
          strokeDasharray="1.6 1.6"
        />
      )}
      <line x1="2" x2={CX - 10} y1={g.top} y2={g.top} stroke={line} strokeWidth="0.8" />

      {/* Model sa fotografija, isprekidano iza kupca. */}
      {ghost && (
        <g
          fill="none"
          stroke="var(--muted-foreground)"
          strokeWidth="0.7"
          strokeDasharray="1.6 1.6"
          opacity="0.75"
        >
          <ellipse cx={ghost.head.cx} cy={ghost.head.cy} rx={ghost.head.rx} ry={ghost.head.ry} />
          <path d={ghost.shirt} />
          <path d={ghost.jeans} />
        </g>
      )}

      {/* Kupac. */}
      {g.ankle &&
        g.feet.map((x) => (
          <rect
            key={`a${x}`}
            x={x - g.ankle!.half}
            y={g.ankle!.top - 1}
            width={g.ankle!.half * 2}
            height={FLOOR - 3 - g.ankle!.top + 1}
            style={{ fill: body }}
          />
        ))}
      {g.feet.map((x) => (
        <rect
          key={`f${x}`}
          x={x - 6.2 * g.k}
          y={FLOOR - 4.4}
          width={12.4 * g.k}
          height={4.4}
          rx={2}
          fill="var(--background)"
          stroke={line}
          strokeWidth="0.8"
        />
      ))}
      <path
        d={g.jeans}
        fill={jeansFill}
        stroke="rgb(0 0 0 / 0.35)"
        strokeWidth="0.6"
        strokeLinejoin="round"
      />
      {g.foldLines.map((d, i) => (
        <path
          key={i}
          d={d}
          fill="none"
          stroke="rgb(255 255 255 / 0.55)"
          strokeWidth="0.7"
          strokeLinecap="round"
        />
      ))}
      {g.arms.map((a, i) => (
        <g key={i} style={{ stroke: body, fill: body }}>
          <line x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} strokeWidth={a.w} strokeLinecap="round" />
          <circle cx={a.hand.cx} cy={a.hand.cy} r={a.hand.r} stroke="none" />
        </g>
      ))}
      <path
        d={g.shirt}
        fill="var(--background)"
        stroke={line}
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      <rect
        x={g.neck.x}
        y={g.neck.y}
        width={g.neck.w}
        height={g.neck.h + 1}
        style={{ fill: body }}
      />
      <ellipse cx={g.head.cx} cy={g.head.cy} rx={g.head.rx} ry={g.head.ry} style={{ fill: body }} />
      <path
        d={`M ${p(g.head.cx - g.head.rx, g.head.cy - 1)} A ${g.head.rx} ${g.head.ry} 0 0 1 ${p(g.head.cx + g.head.rx, g.head.cy - 1)} Q ${p(g.head.cx, g.head.cy - g.head.ry * 0.55)} ${p(g.head.cx - g.head.rx, g.head.cy - 1)} Z`}
        fill={line}
        opacity="0.85"
      />
    </svg>
  );
}
