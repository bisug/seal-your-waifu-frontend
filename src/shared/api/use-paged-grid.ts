import { useCallback, useEffect, useRef, useState } from "react";
import { createPagedGrid } from "./paged.ts";

export function usePagedGrid(endpoint: string, options: any = {}) {
  const ref = useRef<any>(null);
  if (!ref.current) ref.current = createPagedGrid(endpoint, options);
  const grid = ref.current;
  const [state, setState] = useState<any>(grid.getState());

  useEffect(() => grid.subscribe((s: any) => setState(s)), [grid]);
  useEffect(() => {
    void grid.loadMore();
    return () => grid.destroy();
  }, [grid]);

  const sentinelRef = useCallback(
    (el: HTMLElement | null) => {
      grid.observe(el);
    },
    [grid],
  );

  return { state, grid, sentinelRef };
}
