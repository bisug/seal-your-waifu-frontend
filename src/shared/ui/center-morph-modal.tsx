import {
  cloneElement,
  createContext,
  useCallback,
  isValidElement,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

type Ctx = {
  open: boolean;
  setOpen: (v: boolean) => void;
  triggerId: string;
  contentId: string;
};
const ModalCtx = createContext<Ctx | null>(null);
function useModal(name: string) {
  const ctx = useContext(ModalCtx);
  if (!ctx) throw new Error(`${name} must be used within <CenterMorphModal>`);
  return ctx;
}

export function CenterMorphModal({
  children,
  open: controlled,
  defaultOpen = false,
  onOpenChange,
}: {
  children: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const id = useId();
  const [internal, setInternal] = useState(defaultOpen);
  const open = controlled ?? internal;
  const setOpen = useCallback(
    (next: boolean) => {
      if (controlled === undefined) setInternal(next);
      onOpenChange?.(next);
    },
    [controlled, onOpenChange],
  );
  const value = useMemo(
    () => ({
      open,
      setOpen,
      triggerId: `${id}-trigger`,
      contentId: `${id}-content`,
    }),
    [open, setOpen, id],
  );
  return <ModalCtx.Provider value={value}>{children}</ModalCtx.Provider>;
}

export function CenterMorphModalTrigger({
  children,
}: {
  children: ReactElement;
}) {
  const ctx = useModal("CenterMorphModalTrigger");
  if (!isValidElement(children)) return children;
  const child = children as ReactElement<Record<string, unknown>>;
  const onClick = child.props.onClick as
    ((e: React.MouseEvent<HTMLElement>) => void) | undefined;
  return cloneElement(child, {
    id: ctx.triggerId,
    "aria-haspopup": "dialog",
    "aria-expanded": ctx.open,
    "aria-controls": ctx.open ? ctx.contentId : undefined,
    onClick: (e: React.MouseEvent<HTMLElement>) => {
      onClick?.(e);
      if (!e.defaultPrevented) ctx.setOpen(!ctx.open);
    },
  });
}

export function CenterMorphModalClose({
  children,
}: {
  children: ReactElement;
}) {
  const ctx = useModal("CenterMorphModalClose");
  const child = children as ReactElement<Record<string, unknown>>;
  const onClick = child.props.onClick as
    ((e: React.MouseEvent<HTMLElement>) => void) | undefined;
  return cloneElement(child, {
    onClick: (e: React.MouseEvent<HTMLElement>) => {
      onClick?.(e);
      if (!e.defaultPrevented) ctx.setOpen(false);
    },
  });
}

export function CenterMorphModalContent({
  children,
  ariaLabel,
  className = "",
  dismissible = true,
  showCloseButton = true,
}: {
  children: ReactNode;
  ariaLabel: string;
  className?: string;
  dismissible?: boolean;
  showCloseButton?: boolean;
}) {
  const ctx = useModal("CenterMorphModalContent");
  const { open, setOpen } = ctx;
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (dismissible && e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      prev?.focus?.();
    };
  }, [open, dismissible, setOpen]);
  if (!open) return null;
  return createPortal(
    <div className="ui-modal-root" role="presentation">
      <button
        type="button"
        className="ui-modal-backdrop"
        aria-label="Dismiss modal"
        tabIndex={-1}
        onClick={() => dismissible && ctx.setOpen(false)}
      />
      <div className="ui-modal-wrap">
        <div
          ref={panelRef}
          id={ctx.contentId}
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
          tabIndex={-1}
          className={`ui-modal-panel ${className}`.trim()}
        >
          {showCloseButton ? (
            <button
              type="button"
              className="icon-button ui-modal-close"
              aria-label="Close modal"
              onClick={() => ctx.setOpen(false)}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                width="18"
                height="18"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          ) : null}
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}
