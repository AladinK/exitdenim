import { useEffect, useRef } from "react";

/** Strane koje podatke ne drže u React Query (porudžbine) ovde kažu šta povlačenje osvežava. */
const jobs = new Set<() => Promise<unknown> | undefined>();

export const runPullRefresh = () => Promise.all([...jobs].map((job) => job()));

export function usePullRefresh(job: () => Promise<unknown> | undefined) {
  const latest = useRef(job);
  useEffect(() => {
    latest.current = job;
  });
  useEffect(() => {
    const run = () => latest.current();
    jobs.add(run);
    return () => {
      jobs.delete(run);
    };
  }, []);
}
