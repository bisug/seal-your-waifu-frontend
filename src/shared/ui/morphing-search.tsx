import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

export type MorphingSearchItem = {
  id: string;
  title: string;
  description?: string;
  keywords?: string[];
  onSelect?: () => void;
};

function SearchIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}
function CloseIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

export function MorphingSearch({
  items,
  value,
  onValueChange,
  onSelect,
  placeholder = "Search",
  emptyMessage = "No results found.",
  className = "",
}: {
  items: MorphingSearchItem[];
  value?: string;
  onValueChange?: (value: string) => void;
  onSelect?: (item: MorphingSearchItem) => void;
  placeholder?: string;
  emptyMessage?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [internal, setInternal] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const query = value ?? internal;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) =>
      [item.title, item.description ?? "", ...(item.keywords ?? [])]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [items, query]);

  useEffect(() => {
    if (open) requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onDoc = (e: PointerEvent) => {
      if (
        rootRef.current &&
        e.target instanceof Node &&
        !rootRef.current.contains(e.target)
      )
        setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDoc, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDoc, true);
    };
  }, [open]);

  function setQuery(next: string) {
    if (value === undefined) setInternal(next);
    onValueChange?.(next);
    setActive(0);
    if (!open) setOpen(true);
  }
  function choose(item: MorphingSearchItem) {
    item.onSelect?.();
    onSelect?.(item);
    setOpen(false);
  }

  return (
    <div
      ref={rootRef}
      className={`ui-msearch ${open ? "is-open" : ""} ${className}`.trim()}
    >
      <button
        type="button"
        className="ui-msearch-trigger"
        aria-label={placeholder}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="ui-msearch-trigger-icon">
          <SearchIcon />
        </span>
        <span className="ui-msearch-trigger-text">{query || placeholder}</span>
        <kbd className="ui-msearch-kbd">/</kbd>
      </button>
      {open && typeof document !== "undefined"
        ? createPortal(
            <div className="ui-msearch-overlay" role="presentation">
              <button
                type="button"
                className="ui-msearch-backdrop"
                aria-label="Close search"
                onClick={() => setOpen(false)}
              />
              <div
                className="ui-msearch-dialog"
                role="dialog"
                aria-modal="true"
                aria-label={placeholder}
              >
                <div className="ui-msearch-input-row">
                  <span className="ui-msearch-trigger-icon">
                    <SearchIcon />
                  </span>
                  <input
                    ref={inputRef}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={placeholder}
                    className="ui-msearch-input"
                    aria-label={placeholder}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown") {
                        e.preventDefault();
                        setActive((i) =>
                          Math.min(i + 1, Math.max(0, filtered.length - 1)),
                        );
                      } else if (e.key === "ArrowUp") {
                        e.preventDefault();
                        setActive((i) => Math.max(i - 1, 0));
                      } else if (e.key === "Enter" && filtered[active]) {
                        e.preventDefault();
                        choose(filtered[active]);
                      } else if (e.key === "Escape") {
                        setOpen(false);
                      }
                    }}
                  />
                  {query ? (
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="Clear search"
                      onClick={() => setQuery("")}
                    >
                      <CloseIcon />
                    </button>
                  ) : (
                    <kbd className="ui-msearch-kbd">Esc</kbd>
                  )}
                </div>
                <div className="ui-msearch-results" role="listbox">
                  {filtered.length ? (
                    filtered.map((item, index) => (
                      <button
                        key={item.id}
                        type="button"
                        role="option"
                        aria-selected={index === active}
                        className={`ui-msearch-item ${index === active ? "is-active" : ""}`.trim()}
                        onMouseMove={() => setActive(index)}
                        onClick={() => choose(item)}
                      >
                        <span className="ui-msearch-item-copy">
                          <span className="ui-msearch-item-title">
                            {item.title}
                          </span>
                          {item.description ? (
                            <span className="ui-msearch-item-desc">
                              {item.description}
                            </span>
                          ) : null}
                        </span>
                      </button>
                    ))
                  ) : (
                    <p className="ui-msearch-empty">{emptyMessage}</p>
                  )}
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
