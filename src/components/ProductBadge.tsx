import type { Badge } from "@/lib/sale";

/**
 * Znak u gornjem desnom uglu fotografije (sadržaj bira productBadge u lib/sale.ts). Procenat
 * (stvarno sniženje ili uvodna cena) stoji u krugu, kako je tražio direktor (15. 12. 2026);
 * uz uvodnu cenu u krugu piše i „uvodna cena“.
 */
export function ProductBadge({ badge, className = "" }: { badge: Badge; className?: string }) {
  if (badge.pct) {
    return (
      <span
        className={`exit-badge exit-badge-${badge.kind} exit-badge-round ${className}`.trim()}
        title={badge.title}
        aria-label={badge.label}
      >
        <b>{badge.pct}</b>
        {badge.caption && <small>{badge.caption}</small>}
      </span>
    );
  }
  return (
    <span className={`exit-badge exit-badge-${badge.kind} ${className}`.trim()} title={badge.title}>
      {badge.label}
    </span>
  );
}
