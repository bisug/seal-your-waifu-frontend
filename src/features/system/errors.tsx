import { useEffect, useRef } from "react";
import { tgHaptic } from "../../shared/telegram/mini-app.ts";
import { mountTelegramLogin } from "../auth/ui/telegram-login.ts";

const TELEGRAM_URL = "https://t.me/SealYourWaifuBot/app";

type ShellProps = {
  code: string;
  title: string;
  lede: { text: string; color: string };
  body: string;
  icon: { name: string; color: string };
  footer: string;
  children: React.ReactNode;
};

function ErrorShell({
  code,
  title,
  lede,
  body,
  icon,
  footer,
  children,
}: ShellProps) {
  return (
    <section className="error-page">
      <div className={`error-icon error-icon--${icon.color}`}>
        <svg aria-hidden="true">
          <use href={`#i-${icon.name}`}></use>
        </svg>
      </div>
      <p className="error-code font-mono">{code}</p>
      <h1 className="error-title">{title}</h1>
      <p className={`error-lede error-lede--${lede.color}`}>{lede.text}</p>
      <p className="error-body">{body}</p>
      <div className="error-actions">{children}</div>
      <p className="text-meta font-mono error-footer">{footer}</p>
    </section>
  );
}

export function AuthRequired({ onRetry }: { onRetry: () => void }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    mountTelegramLogin(root);
  }, []);
  return (
    <section className="error-page">
      <div className="error-icon error-icon--accent">
        <svg aria-hidden="true">
          <use href="#i-shield"></use>
        </svg>
      </div>
      <h1 className="error-title">Open SEAL in Telegram</h1>
      <p className="error-body">
        Inside Telegram you are signed in automatically. On a browser, sign in
        with your Telegram account below.
      </p>
      <div className="error-actions">
        <a
          className="button"
          href={TELEGRAM_URL}
          target="_blank"
          rel="noreferrer noopener"
          data-action="open-bot"
        >
          Open in Telegram
          <svg aria-hidden="true">
            <use href="#i-external"></use>
          </svg>
        </a>
        <button
          type="button"
          className="button button--ghost"
          onClick={onRetry}
        >
          Retry
        </button>
      </div>
      <p className="auth-divider">
        <span>or sign in on the web</span>
      </p>
      <div className="tg-login" data-tg-login ref={ref}></div>
    </section>
  );
}

export function ServerError({ onRetry }: { onRetry: () => void }) {
  useEffect(() => {
    tgHaptic("notification", "error");
  }, []);
  return (
    <ErrorShell
      code="500"
      title="Server error"
      lede={{ text: "Something went wrong on our end", color: "danger" }}
      body="The server encountered an issue. Please try again in a moment."
      icon={{ name: "alert", color: "danger" }}
      footer="Critical core exception"
    >
      <button type="button" className="button" onClick={onRetry}>
        <svg aria-hidden="true">
          <use href="#i-refresh"></use>
        </svg>{" "}
        Try again
      </button>
    </ErrorShell>
  );
}

export function Forbidden({
  onHome,
  onBack,
}: {
  onHome: () => void;
  onBack: () => void;
}) {
  useEffect(() => {
    tgHaptic("notification", "error");
  }, []);
  return (
    <ErrorShell
      code="403"
      title="Access denied"
      lede={{ text: "Staff access required", color: "warning" }}
      body="This page is only available to the SEAL team."
      icon={{ name: "lock", color: "warning" }}
      footer="Restricted area"
    >
      <button type="button" className="button" onClick={onHome}>
        Back to home
      </button>
      <button type="button" className="button button--ghost" onClick={onBack}>
        Go back
      </button>
    </ErrorShell>
  );
}

export function NotFound({
  onHome,
  onBack,
}: {
  onHome: () => void;
  onBack: () => void;
}) {
  useEffect(() => {
    tgHaptic("notification", "warning");
  }, []);
  return (
    <ErrorShell
      code="404"
      title="Page not found"
      lede={{ text: "This page does not exist", color: "danger" }}
      body="The link may be outdated or mistyped."
      icon={{ name: "alert", color: "danger" }}
      footer="Anomaly detected"
    >
      <button type="button" className="button" onClick={onHome}>
        Go to dashboard
      </button>
      <button type="button" className="button button--ghost" onClick={onBack}>
        Go back
      </button>
    </ErrorShell>
  );
}
