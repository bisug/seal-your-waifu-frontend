import {
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";

type ButtonVariant = "primary" | "ghost";
type ButtonSize = "md" | "sm";

export function Icon({
  name,
  className = "",
}: {
  name: string;
  className?: string;
}) {
  return (
    <svg aria-hidden="true" className={className}>
      <use href={`#${name}`}></use>
    </svg>
  );
}

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  const classes = [
    "button",
    variant === "ghost" ? "button--ghost" : "",
    size === "sm" ? "button--small" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return <button type={type} className={classes} {...props} />;
}

export function Badge({
  children,
  tone = "neutral",
  className = "",
}: {
  children: ReactNode;
  tone?: "neutral" | "active" | "danger";
  className?: string;
}) {
  const toneClass =
    tone === "active"
      ? "chip--active"
      : tone === "danger"
        ? "chip--danger"
        : "";
  return (
    <span className={`chip ${toneClass} ${className}`.trim()}>{children}</span>
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} />;
}

export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <span
      className={`skeleton-line ${className}`.trim()}
      aria-hidden="true"
    ></span>
  );
}

export function Surface({
  as: Tag = "div",
  className = "",
  children,
}: {
  as?: "div" | "section" | "article";
  className?: string;
  children: ReactNode;
}) {
  return <Tag className={className}>{children}</Tag>;
}

export type AlertVariant =
  "default" | "info" | "success" | "warning" | "destructive";

const ALERT_ICON: Record<AlertVariant, string> = {
  default: "i-info",
  info: "i-info",
  success: "i-check",
  warning: "i-warning",
  destructive: "i-warning",
};

export function Alert({
  variant = "default",
  open,
  defaultOpen = true,
  onOpenChange,
  className = "",
  children,
  role,
  ...props
}: HTMLAttributes<HTMLDivElement> & {
  variant?: AlertVariant;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const isOpen = open ?? internalOpen;
  if (!isOpen) return null;
  const resolvedRole =
    role ??
    (variant === "warning" || variant === "destructive" ? "alert" : "status");
  return (
    <div
      {...props}
      role={resolvedRole}
      data-slot="alert"
      data-variant={variant}
      className={`ui-alert ui-alert--${variant} ${className}`.trim()}
    >
      <div className="ui-alert-row">{children}</div>
      <button
        type="button"
        className="ui-alert-close icon-button"
        aria-label="Dismiss alert"
        onClick={() => {
          if (open === undefined) setInternalOpen(false);
          onOpenChange?.(false);
        }}
      >
        <Icon name="i-close" />
      </button>
    </div>
  );
}

export function AlertIcon({
  name,
  className = "",
}: {
  name?: string;
  className?: string;
}) {
  return (
    <span
      data-slot="alert-icon"
      className={`ui-alert-icon ${className}`.trim()}
      aria-hidden="true"
    >
      <Icon name={name ?? "i-info"} />
    </span>
  );
}

export function AlertAutoIcon({
  variant = "default",
}: {
  variant?: AlertVariant;
}) {
  return <AlertIcon name={ALERT_ICON[variant]} />;
}

export function AlertContent({
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      data-slot="alert-content"
      className={`ui-alert-content ${className}`.trim()}
    />
  );
}

export function AlertTitle({
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      data-slot="alert-title"
      className={`ui-alert-title ${className}`.trim()}
    />
  );
}

export function AlertDescription({
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      data-slot="alert-description"
      className={`ui-alert-description ${className}`.trim()}
    />
  );
}

export function AlertAction({
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      data-slot="alert-action"
      className={`ui-alert-action ${className}`.trim()}
    />
  );
}

export function AlertClose({
  className = "",
  onClick,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label="Dismiss alert"
      {...props}
      className={`ui-alert-close icon-button ${className}`.trim()}
      onClick={onClick}
    >
      <Icon name="i-close" />
    </button>
  );
}

export type AnimatedBadgeStatus =
  "neutral" | "info" | "success" | "warning" | "danger" | "loading";
export type AnimatedBadgeSize = "sm" | "md";

const BADGE_ICON: Record<AnimatedBadgeStatus, string> = {
  neutral: "i-dot",
  info: "i-info",
  success: "i-check",
  warning: "i-warning",
  danger: "i-close",
  loading: "i-refresh",
};

export function AnimatedBadge({
  status = "neutral",
  size = "md",
  children,
  icon,
  showIcon = true,
  pulse,
  className = "",
  ...props
}: HTMLAttributes<HTMLSpanElement> & {
  status?: AnimatedBadgeStatus;
  size?: AnimatedBadgeSize;
  icon?: ReactNode;
  showIcon?: boolean;
  pulse?: boolean;
}) {
  const isPulse = pulse ?? status === "loading";
  return (
    <span
      {...props}
      data-slot="animated-badge"
      data-status={status}
      className={`ui-abadge ui-abadge--${status} ui-abadge--${size} ${isPulse ? "ui-abadge--pulse" : ""} ${className}`.trim()}
    >
      {showIcon ? (
        <span
          className={`ui-abadge-icon ${status === "loading" ? "ui-abadge-icon--spin" : ""}`.trim()}
          aria-hidden="true"
        >
          {icon ?? <Icon name={BADGE_ICON[status]} />}
        </span>
      ) : null}
      {children != null && children !== "" ? (
        <span className="ui-abadge-label">{children}</span>
      ) : null}
    </span>
  );
}
