import {
  createContext,
  useContext,
  type ComponentPropsWithoutRef,
} from "react";

export type CardVariant = "outlined" | "muted";
export type CardSize = "default" | "compact";
const CardSizeContext = createContext<CardSize>("default");
export const CARD_TARGET_CLASS = "ui-card-target";

export function Card({
  variant = "outlined",
  size = "default",
  interactive = false,
  selected = false,
  className = "",
  children,
  ...props
}: ComponentPropsWithoutRef<"div"> & {
  variant?: CardVariant;
  size?: CardSize;
  interactive?: boolean;
  selected?: boolean;
}) {
  return (
    <CardSizeContext.Provider value={size}>
      <div
        {...props}
        data-slot="card"
        data-selected={selected || undefined}
        className={`ui-card ui-card--${variant} ui-card--${size} ${interactive ? "ui-card--interactive" : ""} ${selected ? "ui-card--selected" : ""} ${className}`.trim()}
      >
        {children}
      </div>
    </CardSizeContext.Provider>
  );
}
export function CardHeader({
  className = "",
  ...props
}: ComponentPropsWithoutRef<"div">) {
  const size = useContext(CardSizeContext);
  return (
    <div
      {...props}
      data-slot="card-header"
      className={`ui-card-header ui-card-pad--${size} ${className}`.trim()}
    />
  );
}
export function CardTitle({
  as: Tag = "div",
  className = "",
  ...props
}: ComponentPropsWithoutRef<"div"> & { as?: "div" | "h2" | "h3" | "h4" }) {
  return (
    <Tag
      {...props}
      data-slot="card-title"
      className={`ui-card-title ${className}`.trim()}
    />
  );
}
export function CardDescription({
  className = "",
  ...props
}: ComponentPropsWithoutRef<"p">) {
  return (
    <p
      {...props}
      data-slot="card-description"
      className={`ui-card-description ${className}`.trim()}
    />
  );
}
export function CardAction({
  className = "",
  ...props
}: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      {...props}
      data-slot="card-action"
      className={`ui-card-action ${className}`.trim()}
    />
  );
}
export function CardContent({
  className = "",
  ...props
}: ComponentPropsWithoutRef<"div">) {
  const size = useContext(CardSizeContext);
  return (
    <div
      {...props}
      data-slot="card-content"
      className={`ui-card-content ui-card-pad--${size} ${className}`.trim()}
    />
  );
}
export function CardFooter({
  className = "",
  ...props
}: ComponentPropsWithoutRef<"div">) {
  const size = useContext(CardSizeContext);
  return (
    <div
      {...props}
      data-slot="card-footer"
      className={`ui-card-footer ui-card-pad--${size} ${className}`.trim()}
    />
  );
}
