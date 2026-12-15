import type { Badge } from "@/lib/sale";

/**
 * Znak u gornjem desnom uglu fotografije (sadržaj bira productBadge u lib/sale.ts). Procenat
 * stoji sam u malom krugu, kako je tražio direktor (15. 12. 2026): crvenom za stvarno sniženje,
 * crnom za promotivnu cenu novog modela.
 */
export function ProductBadge({ badge, className = "" }: { badge: Badge; className?: string }) {
  const round = badge.pct ? " exit-badge-round" : "";
  return (
    <span
      className={`exit-badge exit-badge-${badge.kind}${round} ${className}`.trim()}
      title={badge.title}
    >
      {badge.pct ?? badge.label}
    </span>
  );
}
