import { MEASURE_HOW, formatCm, inseamTable, sameInseam } from "@/lib/inseam";

/**
 * Dužina nogavice po broju, odmah ispod izbora veličine (vlasnik: najvažnije, da se kupci
 * ne vraćaju zbog dužine). Prikazuje se samo kad je vlasnik upisao dužine.
 */
export function InseamInfo({
  inseam,
  sizes,
  selected,
}: {
  inseam: unknown;
  sizes: string[];
  selected: string | null;
}) {
  const rows = inseamTable(inseam, sizes);
  if (!rows.length) return null;
  const same = sameInseam(rows);
  const all = rows.length === sizes.length;

  return (
    <div className="mt-4 border border-border p-3.5 text-[13px]">
      <div className="text-[11px] font-semibold uppercase tracking-[0.16em]">Dužina nogavice</div>
      {same != null ? (
        <p className="mt-1.5">
          <span className="font-semibold tabular-nums">{formatCm(same)}</span>{" "}
          {all ? "u svim brojevima" : `u brojevima ${rows.map((r) => r.size).join(", ")}`}
        </p>
      ) : (
        <div className="mt-2 overflow-x-auto scrollbar-none">
          <table className="w-full border-collapse text-center tabular-nums">
            <caption className="sr-only">Dužina nogavice po broju, u centimetrima</caption>
            <tbody>
              <tr>
                <th
                  scope="row"
                  className="py-1 pr-2 text-left text-[11px] font-normal text-muted-foreground"
                >
                  Broj
                </th>
                {rows.map((r) => (
                  <td
                    key={r.size}
                    className={`px-1 py-1 text-[12px] ${r.size === selected ? "font-semibold text-foreground" : "text-muted-foreground"}`}
                  >
                    {r.size}
                  </td>
                ))}
              </tr>
              <tr>
                <th
                  scope="row"
                  className="py-1 pr-2 text-left text-[11px] font-normal text-muted-foreground"
                >
                  cm
                </th>
                {rows.map((r) => (
                  <td
                    key={r.size}
                    aria-current={r.size === selected ? "true" : undefined}
                    className={`px-1 py-1 ${r.size === selected ? "bg-foreground font-semibold text-background" : ""}`}
                  >
                    {String(r.cm).replace(".", ",")}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">{MEASURE_HOW}</p>
    </div>
  );
}
