import { useId, useState, type ReactNode } from "react";

export type BouncyAccordionItem = {
  id: string;
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
};

export function BouncyAccordion({
  items,
  defaultValue = null,
  collapsible = true,
  className = "",
}: {
  items: BouncyAccordionItem[];
  defaultValue?: string | null;
  collapsible?: boolean;
  className?: string;
}) {
  const baseId = useId();
  const [openId, setOpenId] = useState<string | null>(defaultValue);
  return (
    <div className={`ui-accordion ${className}`.trim()}>
      {items.map((item) => {
        const open = openId === item.id;
        const contentId = `${baseId}-${item.id}-content`;
        const triggerId = `${baseId}-${item.id}-trigger`;
        return (
          <div
            key={item.id}
            className={`ui-accordion-item ${open ? "is-open" : ""}`.trim()}
            data-state={open ? "open" : "closed"}
          >
            <button
              id={triggerId}
              type="button"
              className="ui-accordion-trigger"
              aria-expanded={open}
              aria-controls={contentId}
              disabled={item.disabled}
              onClick={() =>
                setOpenId((cur) =>
                  cur === item.id ? (collapsible ? null : cur) : item.id,
                )
              }
            >
              {item.icon ? (
                <span className="ui-accordion-icon" aria-hidden="true">
                  {item.icon}
                </span>
              ) : null}
              <span className="ui-accordion-title">{item.title}</span>
              <span className="ui-accordion-chevron" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  width="16"
                  height="16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </span>
            </button>
            <div
              id={contentId}
              role="region"
              aria-labelledby={triggerId}
              className="ui-accordion-panel"
              hidden={!open}
            >
              <div className="ui-accordion-content">{item.description}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
