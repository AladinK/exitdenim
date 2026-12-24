// Crtež kroja: iste noge, menja se samo širina u butini, kolenu i na dnu. Šema, nije u razmeri
// (mere krojeva su poslovna tajna i ne objavljuju se).

export type FitShape =
  | "skinny"
  | "slim"
  | "regular-slim"
  | "regular"
  | "tapered"
  | "relaxed"
  | "bootcut"
  | "flare"
  | "cropped"
  | "cargo"
  | "chino";

export const FIT_LABEL: Record<FitShape, string> = {
  skinny: "Skinny",
  slim: "Slim",
  "regular-slim": "Regular Slim",
  regular: "Regular",
  tapered: "Tapered",
  relaxed: "Relaxed",
  bootcut: "Bootcut",
  flare: "Flare",
  cropped: "Cropped",
  cargo: "Cargo",
  chino: "Chino",
};

type Shape = { hip: number; knee: number; hem: number; end?: number };
const SHAPES: Record<FitShape, Shape> = {
  skinny: { hip: 27, knee: 14, hem: 10 },
  slim: { hip: 28.5, knee: 18, hem: 14 },
  "regular-slim": { hip: 31, knee: 22, hem: 16 },
  regular: { hip: 31, knee: 23.5, hem: 22.5 },
  tapered: { hip: 34, knee: 24, hem: 14 },
  relaxed: { hip: 35, knee: 29, hem: 28 },
  bootcut: { hip: 30, knee: 20, hem: 27 },
  flare: { hip: 29, knee: 17, hem: 38 },
  cropped: { hip: 30, knee: 21, hem: 17, end: 206 },
  cargo: { hip: 34, knee: 28, hem: 21 },
  chino: { hip: 31, knee: 22, hem: 17 },
};

const CX = 60;
const n = (v: number) => Math.round(v * 10) / 10;

/** Jedna nogavica; `d` je 1 za desnu i -1 za levu. */
function leg(s: Shape, d: 1 | -1) {
  const end = s.end ?? 240;
  const kc = Math.max(16, s.knee / 2 + 2.5);
  const hc = Math.max(18, s.hem / 2 + 2.5);
  const x = (v: number) => n(CX + d * v);
  const kneeY = 150;
  return {
    outline: `M${CX} 12 L${x(24)} 12 C${x(26)} 30 ${x(s.hip)} 40 ${x(s.hip)} 62 C${x(s.hip)} 95 ${x(kc + s.knee / 2 + 1)} 120 ${x(kc + s.knee / 2)} ${kneeY} C${x(kc + s.knee / 2)} 185 ${x(hc + s.hem / 2)} 205 ${x(hc + s.hem / 2)} ${end} L${x(hc - s.hem / 2)} ${end} C${x(hc - s.hem / 2)} 205 ${x(kc - s.knee / 2)} 185 ${x(kc - s.knee / 2)} ${kneeY} C${x(kc - s.knee / 2)} 120 ${x(1.5)} 100 ${CX} 74 Z`,
    hem: `M${x(hc - s.hem / 2 + 0.6)} ${end - 5} L${x(hc + s.hem / 2 - 0.6)} ${end - 5}`,
    foot: `M${x(hc - 6)} ${end + (s.end ? 8 : 1)} h${12} v4 q0 5 ${d * 3} 7 v3 h${-15} q${d > 0 ? 0 : 0} -8 0 -14 Z`,
    pocket: `M${x(11)} 19 Q${x(13)} 33 ${x(26.5)} 34`,
    cargo: [x(s.hip - 1) - (d > 0 ? 13 : 0), 98] as const,
  };
}

export function FitFigure({
  fit,
  focus = false,
  className,
}: {
  fit: FitShape;
  focus?: boolean;
  className?: string;
}) {
  const s = SHAPES[fit];
  const legs = [leg(s, -1), leg(s, 1)];
  return (
    <svg
      viewBox="0 0 120 262"
      className={className}
      data-fit={fit}
      data-focus={focus || undefined}
      aria-hidden="true"
    >
      <g className="fit-body">
        {legs.map((l, i) => (
          <path key={i} d={l.outline} />
        ))}
        <rect x={36} y={6} width={48} height={8} rx={1.5} />
      </g>
      <g className="fit-stitch">
        <path d="M37 11.6 H83" />
        <path d="M60 14 V60 Q60 68 52 66 Q50 40 51 15" />
        {legs.map((l, i) => (
          <g key={i}>
            <path d={l.hem} />
            <path d={l.pocket} />
            {fit === "cargo" && (
              <rect x={l.cargo[0]} y={l.cargo[1]} width={13} height={24} rx={1.5} />
            )}
          </g>
        ))}
      </g>
      <circle className="fit-button" cx={60} cy={10} r={1.9} />
    </svg>
  );
}
