import { din } from "@/lib/sale";

/**
 * Stvarna ušteda u dinarima. Iznos uvek dolazi iz obračuna (paket, sniženje sa prethodnom
 * cenom iz baze, uvodna cena do datuma), nikad se ne upisuje rukom. Bez iznosa se ne prikazuje.
 */
export function SavingsIndicator({
  amount,
  label = "Ušteda",
  note,
  chip = false,
  className = "",
}: {
  amount: number;
  label?: string;
  /** Kratko pojašnjenje posle iznosa, npr. „−29%“ ili „uz EXIT DUO“. */
  note?: string;
  chip?: boolean;
  className?: string;
}) {
  if (!(amount > 0)) return null;
  return (
    <span className={`exit-saving${chip ? " exit-saving-chip" : ""} ${className}`.trim()}>
      {label} <b>{din(amount)}</b>
      {note ? <span className="exit-saving-note"> {note}</span> : null}
    </span>
  );
}
