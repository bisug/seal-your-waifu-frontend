import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Icon } from "./primitives";

export type PullToRefreshStatus = "idle" | "pulling" | "ready" | "refreshing";

function resisted(distance: number, maxPull: number) {
  return maxPull * (1 - Math.exp(-Math.max(0, distance) / maxPull));
}

export function PullToRefresh({
  onRefresh,
  children,
  refreshing = false,
  disabled = false,
  threshold = 76,
  maxPull = 132,
  holdDistance = 56,
  pullingLabel = "Pull to refresh",
  releaseLabel = "Release to refresh",
  refreshingLabel = "Refreshing",
  ariaLabel = "Refreshable content",
  className = "",
  contentClassName = "",
  indicatorClassName = "",
}: {
  onRefresh: () => void | Promise<void>;
  children: ReactNode;
  refreshing?: boolean;
  disabled?: boolean;
  threshold?: number;
  maxPull?: number;
  holdDistance?: number;
  pullingLabel?: ReactNode;
  releaseLabel?: ReactNode;
  refreshingLabel?: ReactNode;
  ariaLabel?: string;
  className?: string;
  contentClassName?: string;
  indicatorClassName?: string;
}) {
  const rootRef = useRef<HTMLElement>(null);
  const startY = useRef(0);
  const startX = useRef(0);
  const pulling = useRef(false);
  const pointerId = useRef<number | null>(null);
  const pullRef = useRef(0);
  const statusRef = useRef<PullToRefreshStatus>("idle");
  const busyRef = useRef(false);
  const [pull, setPull] = useState(0);
  const [status, setStatus] = useState<PullToRefreshStatus>("idle");
  const limit = Math.max(maxPull, threshold + 24);
  const hold = Math.min(Math.max(0, holdDistance), threshold);

  const commit = useCallback(
    (nextPull: number, nextStatus: PullToRefreshStatus) => {
      pullRef.current = nextPull;
      statusRef.current = nextStatus;
      setPull(nextPull);
      setStatus(nextStatus);
    },
    [],
  );

  useEffect(() => {
    if (refreshing) {
      busyRef.current = true;
      commit(hold, "refreshing");
    } else if (busyRef.current && statusRef.current === "refreshing") {
      busyRef.current = false;
      commit(0, "idle");
    }
  }, [refreshing, hold, commit]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const canStart = () =>
      !disabled && !refreshing && !busyRef.current && root.scrollTop <= 0;
    const begin = (clientX: number, clientY: number) => {
      startX.current = clientX;
      startY.current = clientY;
      pulling.current = true;
    };
    const move = (clientX: number, clientY: number) => {
      if (!pulling.current) return false;
      const dy = clientY - startY.current;
      const dx = clientX - startX.current;
      if (root.scrollTop > 0 || dy <= 0 || Math.abs(dx) > dy) {
        pulling.current = false;
        commit(0, "idle");
        return false;
      }
      const next = resisted(dy, limit);
      commit(next, next >= threshold ? "ready" : "pulling");
      return true;
    };
    const end = async () => {
      if (!pulling.current) return;
      pulling.current = false;
      pointerId.current = null;
      const should =
        pullRef.current >= threshold &&
        !disabled &&
        !refreshing &&
        !busyRef.current;
      if (!should) {
        commit(0, "idle");
        return;
      }
      busyRef.current = true;
      commit(hold, "refreshing");
      try {
        await onRefresh();
      } finally {
        if (!refreshing) {
          busyRef.current = false;
          commit(0, "idle");
        }
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (!canStart() || e.touches.length !== 1) return;
      const t = e.touches[0];
      begin(t.clientX, t.clientY);
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!pulling.current || e.touches.length !== 1) return;
      const t = e.touches[0];
      if (move(t.clientX, t.clientY)) e.preventDefault();
    };
    const onTouchEnd = () => {
      void end();
    };

    root.addEventListener("touchstart", onTouchStart, { passive: true });
    root.addEventListener("touchmove", onTouchMove, { passive: false });
    root.addEventListener("touchend", onTouchEnd);
    root.addEventListener("touchcancel", onTouchEnd);
    return () => {
      root.removeEventListener("touchstart", onTouchStart);
      root.removeEventListener("touchmove", onTouchMove);
      root.removeEventListener("touchend", onTouchEnd);
      root.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [disabled, refreshing, threshold, limit, hold, onRefresh, commit]);

  const label =
    status === "refreshing"
      ? refreshingLabel
      : status === "ready"
        ? releaseLabel
        : pullingLabel;
  const progress = Math.min(1, pull / threshold);

  return (
    <section
      ref={rootRef}
      aria-label={ariaLabel}
      aria-busy={refreshing || busyRef.current}
      data-state={status}
      className={`ui-ptr ${disabled ? "is-disabled" : ""} ${className}`.trim()}
      onPointerDown={(e) => {
        if (
          e.pointerType === "touch" ||
          e.button !== 0 ||
          disabled ||
          refreshing ||
          busyRef.current ||
          e.currentTarget.scrollTop > 0
        )
          return;
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        startY.current = e.clientY;
        startX.current = e.clientX;
        pulling.current = true;
        pointerId.current = e.pointerId;
      }}
      onPointerMove={(e) => {
        if (!pulling.current || pointerId.current !== e.pointerId) return;
        const dy = e.clientY - startY.current;
        const dx = e.clientX - startX.current;
        if (
          (rootRef.current && rootRef.current.scrollTop > 0) ||
          dy <= 0 ||
          Math.abs(dx) > dy
        )
          return;
        const next = resisted(dy, limit);
        commit(next, next >= threshold ? "ready" : "pulling");
      }}
      onPointerUp={(e) => {
        if (pointerId.current !== e.pointerId) return;
        pulling.current = false;
        pointerId.current = null;
        const should =
          pullRef.current >= threshold &&
          !disabled &&
          !refreshing &&
          !busyRef.current;
        if (!should) {
          commit(0, "idle");
          return;
        }
        busyRef.current = true;
        commit(hold, "refreshing");
        void Promise.resolve(onRefresh()).finally(() => {
          if (!refreshing) {
            busyRef.current = false;
            commit(0, "idle");
          }
        });
      }}
      onPointerCancel={(e) => {
        if (pointerId.current === e.pointerId) {
          pulling.current = false;
          pointerId.current = null;
          commit(0, "idle");
        }
      }}
    >
      <div
        className={`ui-ptr-indicator ${indicatorClassName}`.trim()}
        style={{
          opacity: pull > 0 ? Math.max(0.35, progress) : 0,
          transform: `translate(-50%, ${pull > 0 ? 0 : -8}px) scale(${0.9 + progress * 0.1})`,
        }}
        aria-live="polite"
      >
        <span
          className={`ui-ptr-icon ${status === "refreshing" ? "is-spin" : ""} ${status === "ready" ? "is-ready" : ""}`.trim()}
          aria-hidden="true"
        >
          <Icon
            name={status === "refreshing" ? "i-refresh" : "i-chevron-down"}
          />
        </span>
        <span className="ui-ptr-label">{label}</span>
      </div>
      <div
        className={`ui-ptr-content ${contentClassName}`.trim()}
        style={{ transform: pull > 0 ? `translateY(${pull}px)` : undefined }}
      >
        {children}
      </div>
    </section>
  );
}
