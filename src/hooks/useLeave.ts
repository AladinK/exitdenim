import { useEffect, useState } from "react";

/** Prozor ostaje u strani dok ne izađe (LEAVE_MS prati --move-out u styles.css). */
export const LEAVE_MS = 180;

export function useLeave(open: boolean): { shown: boolean; closing: boolean } {
  const [shown, setShown] = useState(open);
  useEffect(() => {
    if (open) {
      setShown(true);
      return;
    }
    const t = window.setTimeout(() => setShown(false), LEAVE_MS);
    return () => window.clearTimeout(t);
  }, [open]);
  return { shown: open || shown, closing: !open && shown };
}
