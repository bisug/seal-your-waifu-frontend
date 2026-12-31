import type { ReactNode } from "react";

type Props = {
  current: number;
  total: number;
  label?: string;
  showValue?: boolean;
};

export function ProgressBar({
  current,
  total,
  label = "",
  showValue = true,
}: Props) {
  const value =
    Number(total) > 0
      ? Math.min(100, Math.round((Number(current) / Number(total)) * 100))
      : 0;
  return (
    <div className={`progress ${label ? "progress--labelled" : ""}`}>
      {label ? (
        <div className="progress-head">
          <span>{label}</span>
          {showValue ? (
            <span className="font-mono">
              {current} / {total}
            </span>
          ) : null}
        </div>
      ) : null}
      <div
        className="progress-track"
        role="progressbar"
        aria-label={label || "Progress"}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span style={{ inlineSize: `${value}%` }} />
      </div>
    </div>
  );
}

export function SectionHeader({
  kicker = "",
  title,
  description = "",
  action = null,
}: {
  kicker?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        {kicker ? <p className="page-kicker">{kicker}</p> : null}
        <h1 className="page-title">{title}</h1>
        {description ? <p className="page-description">{description}</p> : null}
      </div>
      {action}
    </header>
  );
}

export function StatTile({
  label,
  value,
  feature = false,
}: {
  label: string;
  value: ReactNode;
  feature?: boolean;
}) {
  return (
    <div className={`stat-row${feature ? " stat-row--feature" : ""}`}>
      <span className="stat-label">{label}</span>
      <strong className="stat-value font-mono">{value}</strong>
    </div>
  );
}
