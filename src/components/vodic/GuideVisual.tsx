import { Check, X } from "lucide-react";
import type { GuideVisualData } from "@/lib/vodic";
import { FIT_LABEL, FitFigure } from "./FitFigure";

const SIZES = ["31", "32", "33", "34", "36", "38", "40"];

/** Glavni crtež stranice vodiča. Vrste su opisane u src/lib/vodic.ts. */
export function GuideVisual({ data }: { data: GuideVisualData }) {
  return (
    <figure className={`vodic-visual is-${data.kind}`}>
      <Body data={data} />
      {(data.note || data.kind === "fits") && (
        <figcaption>{data.note ?? "Šema krojeva, nije u razmeri."}</figcaption>
      )}
    </figure>
  );
}

function Body({ data }: { data: GuideVisualData }) {
  switch (data.kind) {
    case "fits":
      return (
        <ul className="vodic-fits" data-count={data.show.length}>
          {data.show.map((f) => (
            <li key={f} data-focus={f === data.focus || undefined}>
              <FitFigure fit={f} focus={f === data.focus} />
              <span>{FIT_LABEL[f]}</span>
            </li>
          ))}
        </ul>
      );
    case "scale": {
      const pct = (v: number) => ((v - data.min) / (data.max - data.min)) * 100;
      return (
        <div className="vodic-scale">
          <p className="vodic-scale-big">
            {data.range[0] === data.range[1] ? data.range[0] : `${data.range[0]}–${data.range[1]}`}{" "}
            <small>{data.unit}</small>
          </p>
          <div className="vodic-scale-bar">
            <span
              style={{
                left: `${pct(data.range[0])}%`,
                width: `${Math.max(2, pct(data.range[1]) - pct(data.range[0]))}%`,
              }}
            />
            {data.marks.map((m) => (
              <i key={m.label} style={{ left: `${pct(m.v)}%` }} />
            ))}
          </div>
          <p className="vodic-scale-ends">
            <span>{data.min}</span>
            <span>{data.max}</span>
          </p>
          <dl>
            {data.marks.map((m) => (
              <div key={m.label}>
                <dt>
                  {String(m.v).replace(".", ",")}
                  {data.unit.length <= 3 ? ` ${data.unit}` : ""}
                </dt>
                <dd>{m.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      );
    }
    case "steps":
      return (
        <ol className="vodic-steps">
          {data.items.map((s, i) => (
            <li key={s.t}>
              <b aria-hidden="true">{i + 1}</b>
              <div>
                <strong>{s.t}</strong>
                <span>{s.d}</span>
              </div>
            </li>
          ))}
        </ol>
      );
    case "sizes":
      return (
        <ul className="vodic-sizes">
          {SIZES.map((s) => (
            <li key={s} data-focus={data.focus.includes(s) || undefined}>
              {s}
            </li>
          ))}
        </ul>
      );
    case "versus":
      return (
        <div className="vodic-versus">
          {[data.left, data.right].map((c) => (
            <div key={c.t}>
              <strong>{c.t}</strong>
              <ul>
                {c.items.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      );
    case "signs":
      return (
        <div className="vodic-signs">
          <ul className="is-good" aria-label="Dobro">
            {data.good.map((i) => (
              <li key={i}>
                <Check aria-hidden="true" />
                {i}
              </li>
            ))}
          </ul>
          <ul className="is-bad" aria-label="Nije dobro">
            {data.bad.map((i) => (
              <li key={i}>
                <X aria-hidden="true" />
                {i}
              </li>
            ))}
          </ul>
        </div>
      );
    case "combo":
      return (
        <dl className="vodic-combo">
          {data.items.map((i) => (
            <div key={i.k}>
              <dt>{i.k}</dt>
              <dd>
                <strong>{i.v}</strong>
                <span>{i.w}</span>
              </dd>
            </div>
          ))}
        </dl>
      );
    case "facts":
      return (
        <ul className="vodic-facts">
          {data.items.map((i) => (
            <li key={i.big + i.small}>
              <strong>{i.big}</strong>
              <span>{i.small}</span>
            </li>
          ))}
        </ul>
      );
  }
}
