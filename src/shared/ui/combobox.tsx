import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { Icon } from "./primitives";

type Item = {
  value: string;
  label: string;
  keywords: string[];
  disabled?: boolean;
};

type Ctx = {
  open: boolean;
  setOpen: (next: boolean) => void;
  value?: string;
  query: string;
  setQuery: (v: string) => void;
  select: (v: string) => void;
  items: Map<string, Item>;
  register: (item: Item) => void;
  unregister: (value: string) => void;
  active: string | null;
  setActive: (v: string | null) => void;
  move: (dir: 1 | -1) => void;
  visible: (item: Item) => boolean;
  listId: string;
  inputId: string;
  rootRef: RefObject<HTMLDivElement | null>;
  inputRef: RefObject<HTMLInputElement | null>;
};

const ComboboxCtx = createContext<Ctx | null>(null);
function useCtx(name: string) {
  const ctx = useContext(ComboboxCtx);
  if (!ctx) throw new Error(`${name} must be used within <Combobox>`);
  return ctx;
}

function match(item: Item, query: string) {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return true;
  const hay = [item.label, item.value, ...item.keywords]
    .join(" ")
    .toLocaleLowerCase();
  let i = 0;
  for (const c of hay) {
    if (c === q[i]) i += 1;
    if (i === q.length) return true;
  }
  return false;
}

export function Combobox({
  value,
  defaultValue,
  onValueChange,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  query: controlledQuery,
  defaultQuery = "",
  onQueryChange,
  children,
  className = "",
}: {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  query?: string;
  defaultQuery?: string;
  onQueryChange?: (query: string) => void;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Map<string, Item>>(new Map());
  const [iv, setIv] = useState(defaultValue);
  const [io, setIo] = useState(defaultOpen);
  const [iq, setIq] = useState(defaultQuery);
  const [active, setActive] = useState<string | null>(null);
  const val = value !== undefined ? value : iv;
  const open = controlledOpen !== undefined ? controlledOpen : io;
  const query = controlledQuery !== undefined ? controlledQuery : iq;

  const setOpen = useCallback(
    (next: boolean) => {
      if (controlledOpen === undefined) setIo(next);
      onOpenChange?.(next);
      if (!next) {
        if (controlledQuery === undefined) setIq("");
        onQueryChange?.("");
      }
    },
    [controlledOpen, controlledQuery, onOpenChange, onQueryChange],
  );
  function setQuery(v: string) {
    if (controlledQuery === undefined) setIq(v);
    onQueryChange?.(v);
    if (!open) setOpen(true);
  }
  function select(next: string) {
    const item = items.get(next);
    if (!item || item.disabled) return;
    if (value === undefined) setIv(next);
    onValueChange?.(next);
    setOpen(false);
    requestAnimationFrame(() =>
      inputRef.current?.focus({ preventScroll: true }),
    );
  }
  function register(item: Item) {
    setItems((m) => {
      const prev = m.get(item.value);
      if (prev?.label === item.label && prev?.disabled === item.disabled)
        return m;
      const n = new Map(m);
      n.set(item.value, item);
      return n;
    });
  }
  function unregister(itemValue: string) {
    setItems((m) => {
      if (!m.has(itemValue)) return m;
      const n = new Map(m);
      n.delete(itemValue);
      return n;
    });
  }
  const visibleItems = useMemo(
    () =>
      Array.from(items.values()).filter(
        (item) => match(item, query) && !item.disabled,
      ),
    [items, query],
  );
  function visible(item: Item) {
    return match(item, query);
  }
  function move(dir: 1 | -1) {
    if (!visibleItems.length) return;
    const idx = active ? visibleItems.findIndex((i) => i.value === active) : -1;
    const next =
      idx < 0
        ? dir === 1
          ? 0
          : visibleItems.length - 1
        : (idx + dir + visibleItems.length) % visibleItems.length;
    setActive(visibleItems[next]?.value ?? null);
  }

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: PointerEvent) => {
      const t = e.target as Node | null;
      if (t && rootRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDoc, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDoc, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  useEffect(() => {
    if (!open) return;
    const hit = visibleItems.find((i) => i.value === active);
    if (!hit) setActive(visibleItems[0]?.value ?? null);
  }, [open, query, visibleItems, active]);

  const ctx: Ctx = {
    open,
    setOpen,
    value: val,
    query,
    setQuery,
    select,
    items,
    register,
    unregister,
    active,
    setActive,
    move,
    visible,
    listId: `${id}-list`,
    inputId: `${id}-input`,
    rootRef,
    inputRef,
  };

  return (
    <ComboboxCtx.Provider value={ctx}>
      <div
        ref={rootRef}
        className={`ui-combobox ${className}`.trim()}
        data-open={open ? "true" : "false"}
      >
        {children}
      </div>
    </ComboboxCtx.Provider>
  );
}

export function ComboboxTrigger({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const ctx = useCtx("ComboboxTrigger");
  return (
    <div
      className={`ui-combobox-trigger ${className}`.trim()}
      onPointerDown={(e) => {
        if (e.target === ctx.inputRef.current) return;
        e.preventDefault();
        ctx.inputRef.current?.focus({ preventScroll: true });
        ctx.setOpen(!ctx.open);
      }}
    >
      <span className="ui-combobox-trigger-body">{children}</span>
      <Icon name="i-chevron-right" className="ui-combobox-caret" />
    </div>
  );
}

export function ComboboxValue({
  placeholder = "Select...",
}: {
  placeholder?: string;
}) {
  const ctx = useCtx("ComboboxValue");
  const label = ctx.value ? ctx.items.get(ctx.value)?.label : undefined;
  return (
    <span
      className={`ui-combobox-value ${label ? "" : "is-placeholder"}`.trim()}
    >
      {label ?? placeholder}
    </span>
  );
}

export function ComboboxInput({
  placeholder = "Search...",
  "aria-label": ariaLabel = "Search options",
}: {
  placeholder?: string;
  "aria-label"?: string;
}) {
  const ctx = useCtx("ComboboxInput");
  const selected = ctx.value ? ctx.items.get(ctx.value)?.label : "";
  function onKeyDown(e: ReactKeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!ctx.open) ctx.setOpen(true);
      else ctx.move(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!ctx.open) ctx.setOpen(true);
      else ctx.move(-1);
    } else if (e.key === "Enter" && ctx.open && ctx.active) {
      e.preventDefault();
      ctx.select(ctx.active);
    } else if (e.key === "Escape") {
      e.preventDefault();
      ctx.setOpen(false);
    }
  }
  return (
    <input
      ref={ctx.inputRef}
      id={ctx.inputId}
      className="ui-combobox-input"
      role="combobox"
      aria-label={ariaLabel}
      aria-expanded={ctx.open}
      aria-controls={ctx.listId}
      aria-autocomplete="list"
      autoComplete="off"
      value={ctx.open ? ctx.query : selected}
      placeholder={placeholder}
      onFocus={() => ctx.setOpen(true)}
      onChange={(e) => ctx.setQuery(e.target.value)}
      onKeyDown={onKeyDown}
    />
  );
}

export function ComboboxContent({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const ctx = useCtx("ComboboxContent");
  if (!ctx.open) return null;
  return (
    <div className={`ui-combobox-content ${className}`.trim()}>{children}</div>
  );
}

export function ComboboxList({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const ctx = useCtx("ComboboxList");
  return (
    <div
      id={ctx.listId}
      role="listbox"
      className={`ui-combobox-list ${className}`.trim()}
    >
      {children}
    </div>
  );
}

export function ComboboxItem({
  value,
  children,
  keywords = [],
  disabled = false,
  className = "",
}: {
  value: string;
  children: ReactNode;
  keywords?: string[];
  disabled?: boolean;
  className?: string;
}) {
  const ctx = useCtx("ComboboxItem");
  const label = typeof children === "string" ? children : value;
  const { register, unregister } = ctx;
  useEffect(() => {
    register({ value, label, keywords, disabled });
    return () => unregister(value);
  }, [register, unregister, value, label, disabled, keywords]);
  const item = { value, label, keywords, disabled };
  if (!ctx.visible(item)) return null;
  const active = ctx.active === value;
  const selected = ctx.value === value;
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      disabled={disabled}
      className={`ui-combobox-item ${active ? "is-active" : ""} ${selected ? "is-selected" : ""} ${className}`.trim()}
      onPointerMove={() => {
        if (!disabled) ctx.setActive(value);
      }}
      onPointerDown={(e) => e.preventDefault()}
      onClick={() => ctx.select(value)}
    >
      <span className="ui-combobox-item-label">{children}</span>
      {selected ? (
        <Icon name="i-check" className="ui-combobox-check" />
      ) : (
        <span className="ui-combobox-check" />
      )}
    </button>
  );
}

export function ComboboxEmpty({
  children = "No results.",
  className = "",
}: {
  children?: ReactNode;
  className?: string;
}) {
  const ctx = useCtx("ComboboxEmpty");
  const any = Array.from(ctx.items.values()).some((item) => ctx.visible(item));
  if (any) return null;
  return (
    <div className={`ui-combobox-empty ${className}`.trim()} role="status">
      {children}
    </div>
  );
}
