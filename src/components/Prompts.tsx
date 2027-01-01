import { lazy, Suspense, useEffect, useState } from "react";
import { onEngaged } from "@/lib/prompts";

const PromptsWindow = lazy(() => import("./PromptsWindow"));

/**
 * Prozori koji se sami otvaraju (korpa čeka, koji broj, pomoć pri izboru). Njihov kod se učitava tek
 * kad posetilac prvi put dodirne stranu, pa ne usporava otvaranje i ne postoji za pretraživače.
 */
export function Prompts() {
  const [on, setOn] = useState(false);
  useEffect(() => onEngaged(() => setOn(true)), []);
  return on ? (
    <Suspense fallback={null}>
      <PromptsWindow />
    </Suspense>
  ) : null;
}
