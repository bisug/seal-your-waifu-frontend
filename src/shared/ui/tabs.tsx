import {
  createContext,
  useContext,
  useId,
  useState,
  type HTMLAttributes,
  type ReactNode,
} from "react";

type Ctx = { value: string; setValue: (v: string) => void; base: string };
const TabsCtx = createContext<Ctx | null>(null);
function useTabs() {
  const ctx = useContext(TabsCtx);
  if (!ctx) throw new Error("Tabs.* must be used inside <Tabs>");
  return ctx;
}

export function Tabs({
  value,
  defaultValue = "",
  onValueChange,
  className = "",
  children,
}: {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  className?: string;
  children: ReactNode;
}) {
  const [internal, setInternal] = useState(defaultValue);
  const current = value ?? internal;
  const base = useId();
  const setValue = (v: string) => {
    if (value === undefined) setInternal(v);
    onValueChange?.(v);
  };
  return (
    <TabsCtx.Provider value={{ value: current, setValue, base }}>
      <div className={`ui-tabs ${className}`.trim()}>{children}</div>
    </TabsCtx.Provider>
  );
}

export function TabsList({
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      role="tablist"
      className={`ui-tabs-list ${className}`.trim()}
      {...props}
    />
  );
}

export function TabsTrigger({
  value,
  className = "",
  children,
  ...props
}: HTMLAttributes<HTMLButtonElement> & { value: string }) {
  const ctx = useTabs();
  const active = ctx.value === value;
  const id = `${ctx.base}-tab-${value}`;
  const panelId = `${ctx.base}-panel-${value}`;
  return (
    <button
      {...props}
      type="button"
      role="tab"
      id={id}
      aria-selected={active}
      aria-controls={panelId}
      tabIndex={active ? 0 : -1}
      className={`ui-tabs-trigger ${active ? "is-active" : ""} ${className}`.trim()}
      onClick={(e) => {
        props.onClick?.(e);
        if (!e.defaultPrevented) ctx.setValue(value);
      }}
    >
      {children}
    </button>
  );
}

export function TabsContent({
  value,
  className = "",
  children,
  ...props
}: HTMLAttributes<HTMLDivElement> & { value: string }) {
  const ctx = useTabs();
  const active = ctx.value === value;
  return (
    <div
      {...props}
      role="tabpanel"
      id={`${ctx.base}-panel-${value}`}
      aria-labelledby={`${ctx.base}-tab-${value}`}
      hidden={!active}
      tabIndex={0}
      className={`ui-tabs-content ${className}`.trim()}
    >
      {children}
    </div>
  );
}
