import type { ReactNode } from "react";
import type { JeansPart } from "@/lib/fit/jeans-measure";

// Jedan crtež farmerki koje leže ravno na stolu; svaki korak ga gleda iz druge blizine. Četiri
// jedinice su jedan centimetar, pa su i „2 cm ispod prepona“ na crtežu zaista 2 cm. Građa je prava:
// pojas sa dugmetom i dve prednje gajke, šlic sa štepom na levoj strani nosioca, džepčić u desnom
// džepu, jedna nitna po džepu (kod bočnog šava, kao na EXIT farmerkama), sastav šavova u preponama,
// unutrašnji štep i porub.

const LEFT_LEG =
  "M60 51 C55 74 47 92 44 112 C41 132 40 142 40 158 C40 200 41 236 40 276 C39 340 37.5 410 36 472 Q76 477 116 476.5 C120 404 125 336 128 276 C131 232 137 188 143 166 C145.5 157 148 152 150 148";
/** Tkanina jedne polovine; desna se preslika. */
const HALF = `${LEFT_LEG} V45 L62 34 Z`;

/** Unutrašnji šav leve nogavice na crtežu, od prepona do poruba. */
const INSEAM =
  "M150 148 C148 152 145.5 157 143 166 C137 188 131 232 128 276 C125 336 120 404 116 476.5";

/** Delovi koji su isti levo i desno (desno se samo preslika). */
function Side() {
  return (
    <>
      <path className="cloth" d={HALF} />
      {/* Džep: otvor od pojasa do bočnog šava, dupli štep */}
      <path className="seam" d="M95 54.6 C94 72 80 86.5 51.2 88.5" />
      <path className="stitch" d="M98.6 54.8 C97.6 74.5 82 90.4 50.4 92.4" />
      <circle className="rivet" cx="57.2" cy="85.2" r="1.7" />
      {/* Štep po unutrašnjem šavu i porub */}
      <path
        className="stitch"
        d="M146.4 150.6 C143.6 155 141.6 160 139.4 167 C133.4 189 127.4 232 124.4 276 C121.4 336 116.6 404 112.8 470"
      />
      <path className="seam thin" d="M36.2 466.6 Q76 471.6 116.4 471" />
      <path className="contour" d={LEFT_LEG} />
      {/* Nabori koje pravi međunožje kad farmerke leže */}
      <path className="fold" d="M139 141 C129 143.5 118 142 108 137" />
      <path className="fold" d="M137 150 C127 155 117 156 107 153" />
    </>
  );
}

function Jeans() {
  return (
    <g>
      {/* Unutrašnja strana zadnjeg pojasa, vidi se iznad prednjeg */}
      <path className="inside" d="M62 34 Q150 23 238 34 Q150 46 62 34 Z" />
      <Side />
      <g transform="translate(300 0) scale(-1 1)">
        <Side />
      </g>
      {/* Džepčić, u desnom džepu nosioca */}
      <path className="seam" d="M67 84.8 L65.4 65 L94.2 66.6" />
      <path className="stitch" d="M66 68.6 L93.8 70.2" />
      {/* Šlic: srednji šav i štep u obliku slova J */}
      <path className="seam" d="M150 57 V148" />
      <path className="stitch" d="M169 56.4 V104 C169 118 162 125.4 150.6 127.4" />
      <path className="stitch" d="M165.4 56.6 V103 C165.4 114.6 160 121.4 150.6 123.4" />
      <path className="stitch" d="M153.4 128 V144.6" />
      <path className="seam" d="M151 125.4 h6" />
      {/* Pojas */}
      <path className="cloth" d="M62 34 Q150 46 238 34 L240 51 Q150 63.4 60 51 Z" />
      <path className="contour" d="M62 34 Q150 46 238 34 L240 51 Q150 63.4 60 51 Z" />
      <path className="stitch" d="M62.4 37 Q150 49 237.6 37" />
      <path className="stitch" d="M60.6 47.8 Q150 60.2 239.4 47.8" />
      <path className="seam" d="M140.6 39.9 V57.1" />
      <circle className="button" cx="149.6" cy="48.6" r="5" />
      <circle className="seam thin" cx="149.6" cy="48.6" r="2" />
      <path className="loop" d="M101.2 38.4 h6.2 v21.4 h-6.2 z" />
      <path className="loop" d="M192.6 38.4 h6.2 v21.4 h-6.2 z" />
    </g>
  );
}

/** Zelena merna linija sa zatvorenim krajevima; `k` drži iste krajeve u svakoj blizini. */
function Line({ d, caps, k }: { d: string; caps: [number, number, number][]; k: number }) {
  return (
    <g className="measure">
      <path className="halo" d={d} />
      <path className="line" d={d} />
      {caps.map(([x, y, angle]) => (
        <path
          key={`${x}-${y}`}
          className="cap"
          d={`M0 ${-7 * k} V${7 * k}`}
          transform={`translate(${x} ${y}) rotate(${angle})`}
        />
      ))}
    </g>
  );
}

const VIEWS: Record<JeansPart, { box: string; mark: ReactNode }> = {
  waist: {
    box: "30 8 240 155",
    mark: (
      <Line
        k={0.7}
        d="M62 34 H238"
        caps={[
          [62, 34, 0],
          [238, 34, 0],
        ]}
      />
    ),
  },
  thigh: {
    box: "20 96 196 126.6",
    mark: (
      <>
        <path className="guide" d="M150 148 H180" />
        <path className="guide" d="M148 156 H180" />
        <path className="gap" d="M174 135 V147 M174 157 V169" />
        <path
          className="arrow"
          d="M171.6 143.6 L174 147.4 L176.4 143.6 M171.6 160.4 L174 156.6 L176.4 160.4"
        />
        <text x="183" y="155">
          2 cm
        </text>
        <Line
          k={0.57}
          d="M40 156 H146"
          caps={[
            [40, 156, 0],
            [146.2, 156, 0],
          ]}
        />
      </>
    ),
  },
  inseam: {
    box: "-228 14 756 478",
    mark: (
      <Line
        k={2.1}
        d={INSEAM}
        caps={[
          [150, 148, 90],
          [116, 476.5, 94],
        ]}
      />
    ),
  },
  hip: {
    box: "30 8 240 155",
    mark: (
      <Line
        k={0.7}
        d="M44.4 110 H255.6"
        caps={[
          [44.4, 110, 0],
          [255.6, 110, 0],
        ]}
      />
    ),
  },
};

export function JeansDrawing({ part, label }: { part: JeansPart; label: string }) {
  const { box, mark } = VIEWS[part];
  return (
    <svg
      key={part}
      className="exit-jeans"
      data-part={part}
      viewBox={box}
      role="img"
      aria-label={label}
    >
      <Jeans />
      {mark}
    </svg>
  );
}
