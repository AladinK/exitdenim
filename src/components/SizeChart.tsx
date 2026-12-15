import { chartTable, numberCm, type ChartTable } from "@/lib/size-chart";

/**
 * Tabela mera farmerki po broju (cm): red po broju, kolone struk, kukovi, butina, koleno, donji
 * obim i dužina nogavice. Mere su sa radioničkog tehničkog lista kroja (`size-chart.ts`).
 */
export function SizeChartTable({ table, selected }: { table: ChartTable; selected?: string | null }) {
  return (
    <>
      <div className="overflow-x-auto scrollbar-none">
        <table className="w-full border-collapse text-center text-[12.5px] tabular-nums">
          <caption className="sr-only">
            Mere {table.fit} farmerki po broju, u centimetrima
          </caption>
          <thead>
            <tr className="text-[11px] text-muted-foreground">
              <th scope="col" className="px-2 py-1.5 text-left font-normal">
                Broj
              </th>
              {table.columns.map((c) => (
                <th key={c.key} scope="col" title={c.label} className="px-1.5 py-1.5 font-normal">
                  {c.short}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r) => {
              const on = r.size === selected;
              return (
                <tr
                  key={r.size}
                  aria-current={on ? "true" : undefined}
                  className={`border-t border-border ${on ? "bg-secondary font-semibold" : ""}`}
                >
                  <th scope="row" className="px-2 py-1.5 text-left font-semibold">
                    {r.size}
                  </th>
                  {r.cells.map((v, i) => (
                    <td key={table.columns[i].key} className="px-1.5 py-1.5">
                      {v == null ? "—" : numberCm(v)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
        Mere farmerki, ne tela, u centimetrima. Obimi su obimi cele farmerke, a dužina nogavice je po
        unutrašnjem šavu. Uporedite ih sa farmerkama koje vam najbolje stoje.
      </p>
    </>
  );
}

/**
 * Zatvorena tabela mera ispod izbora broja na strani modela; izabrani broj je istaknut. Ne
 * prikazuje ništa za kroj koji nema radionički list mera.
 */
export function SizeChart({
  fit,
  sizes,
  selected,
}: {
  fit?: string | null;
  sizes: readonly string[];
  selected: string | null;
}) {
  const table = chartTable(fit, sizes);
  if (!table) return null;
  return (
    <details className="group mt-4 border border-border text-[13px]">
      <summary className="flex cursor-pointer list-none items-center justify-between p-3.5 text-[11px] font-semibold uppercase tracking-[0.16em]">
        Tabela mera
        <span aria-hidden className="text-lg leading-none transition-transform group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="px-3.5 pb-3.5">
        <SizeChartTable table={table} selected={selected} />
      </div>
    </details>
  );
}
