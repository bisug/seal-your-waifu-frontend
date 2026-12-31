import { useId } from "react";

export function Checkbox({
  checked,
  onCheckedChange,
  disabled,
  indeterminate,
  label,
  description,
  className = "",
  id,
  "aria-label": ariaLabel,
  "aria-describedby": ariaDescribedBy,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  indeterminate?: boolean;
  label?: string;
  description?: string;
  className?: string;
  id?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
}) {
  const autoId = useId();
  const cid = id ?? autoId;
  const descriptionId = description ? `${cid}-description` : undefined;
  const describedBy =
    [ariaDescribedBy, descriptionId].filter(Boolean).join(" ") || undefined;
  return (
    <label
      htmlFor={cid}
      className={`ui-check ${disabled ? "is-disabled" : ""} ${className}`.trim()}
    >
      <button
        id={cid}
        type="button"
        role="checkbox"
        aria-checked={indeterminate ? "mixed" : checked}
        aria-label={ariaLabel}
        aria-describedby={describedBy}
        disabled={disabled}
        data-state={
          checked ? "checked" : indeterminate ? "indeterminate" : "unchecked"
        }
        className={`ui-check-box ${checked || indeterminate ? "is-on" : ""}`.trim()}
        onClick={() => !disabled && onCheckedChange(!checked)}
      >
        {indeterminate ? (
          <span className="ui-check-mark">-</span>
        ) : checked ? (
          <span className="ui-check-mark">✓</span>
        ) : null}
      </button>
      {label || description ? (
        <span className="ui-check-text">
          {label ? <span className="ui-check-label">{label}</span> : null}
          {description ? (
            <span id={descriptionId} className="ui-check-desc">
              {description}
            </span>
          ) : null}
        </span>
      ) : null}
    </label>
  );
}
