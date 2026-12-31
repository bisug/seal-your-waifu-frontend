import { html, raw } from "../../shared/lib/dom.js";
import { tgHaptic } from "../../shared/telegram/mini-app.js";

const TELEGRAM_URL = "https://t.me/SealYourWaifuBot/app";

function errorShell({ code, title, lede, body, icon, actions, footer }) {
  return html`
    <section class="error-page">
      <div class="error-icon error-icon--${icon.color}">
        <svg aria-hidden="true"><use href="#i-${icon.name}"></use></svg>
      </div>
      <p class="error-code font-mono">${code}</p>
      <h1 class="error-title">${title}</h1>
      <p class="error-lede error-lede--${lede.color}">${lede.text}</p>
      <p class="error-body">${body}</p>
      <div class="error-actions">${raw(actions)}</div>
      <p class="text-meta font-mono error-footer">${footer}</p>
    </section>
  `;
}

export function renderAuthRequired() {
  return html`
    <section class="error-page">
      <div class="error-icon error-icon--accent">
        <svg aria-hidden="true"><use href="#i-shield"></use></svg>
      </div>
      <h1 class="error-title">Open SEAL in Telegram</h1>
      <p class="error-body">
        Inside Telegram you are signed in automatically. On a browser, sign in
        with your Telegram account below.
      </p>
      <div class="error-actions">
        <a
          class="button"
          href="${TELEGRAM_URL}"
          target="_blank"
          rel="noreferrer noopener"
          data-action="open-bot"
        >
          Open in Telegram
          <svg aria-hidden="true"><use href="#i-external"></use></svg>
        </a>
        <button type="button" class="button button--ghost" data-action="retry">
          Retry
        </button>
      </div>
      <p class="auth-divider"><span>or sign in on the web</span></p>
      <div class="tg-login" data-tg-login></div>
    </section>
  `;
}

export function renderServerError() {
  tgHaptic("notification", "error");
  return errorShell({
    code: "500",
    title: "Server error",
    lede: { text: "Something went wrong on our end", color: "danger" },
    body: "The server encountered an issue. Please try again in a moment.",
    icon: { name: "alert", color: "danger" },
    actions: html`<button type="button" class="button" data-action="retry">
      <svg aria-hidden="true"><use href="#i-refresh"></use></svg> Try again
    </button>`,
    footer: "Critical core exception",
  });
}

export function renderForbidden() {
  tgHaptic("notification", "error");
  return errorShell({
    code: "403",
    title: "Access denied",
    lede: { text: "Staff access required", color: "warning" },
    body: "This page is only available to the SEAL team.",
    icon: { name: "lock", color: "warning" },
    actions: html`
      <button type="button" class="button" data-action="home">
        Back to home
      </button>
      <button type="button" class="button button--ghost" data-action="back">
        Go back
      </button>
    `,
    footer: "Restricted area",
  });
}

export function renderNotFound() {
  tgHaptic("notification", "warning");
  return errorShell({
    code: "404",
    title: "Page not found",
    lede: { text: "This page does not exist", color: "danger" },
    body: "The link may be outdated or mistyped.",
    icon: { name: "alert", color: "danger" },
    actions: html`
      <button type="button" class="button" data-action="home">
        Go to dashboard
      </button>
      <button type="button" class="button button--ghost" data-action="back">
        Go back
      </button>
    `,
    footer: "Anomaly detected",
  });
}
