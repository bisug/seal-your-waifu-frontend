import { useEffect, useRef } from "react";

type PageHandle = { unmount?: () => void };
type MountFn = (root: HTMLElement, context: unknown) => PageHandle | void;

export function LegacyPage({
  mount,
  context,
}: {
  mount: MountFn;
  context: unknown;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const page = mount(root, context);
    return () => {
      if (page && typeof page.unmount === "function") page.unmount();
      root.replaceChildren();
    };
  }, [mount, context]);
  return <div ref={ref} />;
}
