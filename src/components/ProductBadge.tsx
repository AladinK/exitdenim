import type { Badge } from "@/lib/sale";

/** Znak u gornjem desnom uglu fotografije (sadržaj bira productBadge u lib/sale.ts). */
export function ProductBadge({ badge, className = "" }: { badge: Badge; className?: string }) {
  return (
    <span className={`exit-badge exit-badge-${badge.kind} ${className}`.trim()} title={badge.title}>
      {badge.label}
    </span>
  );
}
