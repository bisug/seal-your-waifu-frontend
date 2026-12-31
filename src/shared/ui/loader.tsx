import { useEffect, useState } from "react";

export type LoaderVariant =
  | "spinner"
  | "dots"
  | "bars"
  | "dot-matrix"
  | "dither"
  | "ascii"
  | "ascii-line"
  | "ascii-braille"
  | "ascii-blocks"
  | "ascii-bounce"
  | "percent";

const ASCII: Record<string, string[]> = {
  ascii: ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"],
  "ascii-line": ["|", "/", "-", "\\"],
  "ascii-braille": ["⣾", "⣽", "⣻", "⢿", "⡿", "⣟", "⣯", "⣷"],
  "ascii-blocks": [
    "▁",
    "▂",
    "▃",
    "▄",
    "▅",
    "▆",
    "▇",
    "█",
    "▇",
    "▆",
    "▅",
    "▄",
    "▃",
    "▂",
  ],
  "ascii-bounce": ["⠁", "⠂", "⠄", "⡀", "⢀", "⠠", "⠐", "⠈"],
};

export function Loader({
  variant = "spinner",
  size = 24,
  speed = 1,
  label = "Loading",
  className = "",
}: {
  variant?: LoaderVariant;
  size?: number;
  speed?: number;
  label?: string;
  className?: string;
}) {
  return (
    <span
      role="status"
      aria-label={label}
      className={`ui-loader ui-loader--${variant} ${className}`.trim()}
      style={{
        ["--loader-size" as string]: `${size}px`,
        ["--loader-speed" as string]: `${speed}s`,
      }}
    >
      {variant === "spinner" ? <Spinner /> : null}
      {variant === "dots" ? <Dots /> : null}
      {variant === "bars" ? <Bars /> : null}
      {variant === "dot-matrix" ? <Matrix count={9} /> : null}
      {variant === "dither" ? <Matrix count={16} dither /> : null}
      {ASCII[variant] ? (
        <Ascii frames={ASCII[variant]} speed={speed} size={size} />
      ) : null}
      {variant === "percent" ? <Percent speed={speed} size={size} /> : null}
      <span className="visually-hidden">{label}</span>
    </span>
  );
}

function Spinner() {
  return (
    <svg viewBox="0 0 24 24" className="ui-loader-svg" aria-hidden="true">
      <circle cx="12" cy="12" r="9" className="ui-loader-track" />
      <path d="M12 3a9 9 0 0 1 9 9" className="ui-loader-arc" />
    </svg>
  );
}

function Dots() {
  return (
    <span className="ui-loader-dots" aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}

function Bars() {
  return (
    <span className="ui-loader-bars" aria-hidden="true">
      <span />
      <span />
      <span />
      <span />
    </span>
  );
}

function Matrix({
  count,
  dither = false,
}: {
  count: number;
  dither?: boolean;
}) {
  const n = dither ? 4 : 3;
  const order = dither
    ? [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
    : Array.from({ length: 9 }, (_, i) => i);
  return (
    <span
      className={`ui-loader-matrix ${dither ? "is-dither" : ""}`.trim()}
      style={{ ["--n" as string]: n }}
      aria-hidden="true"
    >
      {Array.from({ length: count }, (_, i) => (
        <span key={i} style={{ ["--i" as string]: dither ? order[i] : i }} />
      ))}
    </span>
  );
}

function Ascii({
  frames,
  speed,
  size,
}: {
  frames: string[];
  speed: number;
  size: number;
}) {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    const id = window.setInterval(
      () => setFrame((f) => (f + 1) % frames.length),
      Math.max(40, (speed / frames.length) * 1000),
    );
    return () => window.clearInterval(id);
  }, [frames, speed]);
  return (
    <span
      className="ui-loader-ascii"
      style={{ fontSize: size }}
      aria-hidden="true"
    >
      {frames[frame % frames.length]}
    </span>
  );
}

function Percent({ speed, size }: { speed: number; size: number }) {
  const [p, setP] = useState(0);
  useEffect(() => {
    const dur = Math.max(300, speed * 1400);
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = ((now - start) % dur) / dur;
      setP(Math.round(t * 100));
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [speed]);
  return (
    <span
      className="ui-loader-percent"
      style={{ width: Math.max(44, size * 1.6) }}
      aria-hidden="true"
    >
      <span
        className="ui-loader-percent-num"
        style={{ fontSize: Math.max(12, size * 0.45) }}
      >
        {p}%
      </span>
      <span className="ui-loader-percent-track">
        <span style={{ width: `${p}%` }} />
      </span>
    </span>
  );
}
