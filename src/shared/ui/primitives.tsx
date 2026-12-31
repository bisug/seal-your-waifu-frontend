import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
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
