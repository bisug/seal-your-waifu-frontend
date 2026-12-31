import { useId } from "react";

export function Switch({
  checked,
  onCheckedChange,
  disabled,
  label,
  ariaLabel,
  className = "",
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
  ariaLabel?: string;
  className?: string;
}) {
  const id = useId();
  return (
    <span className={`ui-switch-wrap ${className}`.trim()}>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabel}
        disabled={disabled}
        data-state={checked ? "checked" : "unchecked"}
        className={`ui-switch ${checked ? "is-on" : ""}`.trim()}
        onClick={() => !disabled && onCheckedChange(!checked)}
      >
        <span className="ui-switch-thumb" />
      </button>
      {label ? (
        <label htmlFor={id} className="ui-switch-label">
          {label}
        </label>
      ) : null}
    </span>
  );
}
