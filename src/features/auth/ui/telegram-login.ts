// @ts-nocheck
import {
  apiFetch,
  getErrorMessage,
  setSessionToken,
} from "../../../shared/api/client.ts";
import { showToast } from "../../../shared/ui/feedback.ts";

// Telegram Login via OpenID Connect for browsers outside the Mini App.
function callbackParams() {
  const params = new URLSearchParams(globalThis.location?.search ?? "");
  const code = params.get("code");
  const state = params.get("state");
  return code && state ? { code, state } : null;
}

function clearCallbackParams() {
  const url = `${globalThis.location?.pathname ?? "/"}${globalThis.location?.hash ?? ""}`;
  globalThis.history?.replaceState?.(null, "", url);
}

async function completeLogin(data) {
  try {
    const result = await apiFetch("/telegram_login/callback", {
      method: "POST",
      body: JSON.stringify(data),
    });
    if (!result?.token) throw new Error("Login failed.");
    setSessionToken(result.token);
    clearCallbackParams();
    globalThis.location?.reload?.();
  } catch (error) {
    showToast(getErrorMessage(error), "error");
  }
}

async function startLogin(button) {
  button.disabled = true;
  try {
    const data = await apiFetch("/telegram_login/start");
    if (!data?.url) throw new Error("Telegram login is unavailable.");
    globalThis.location?.assign?.(data.url);
  } catch (error) {
    showToast(getErrorMessage(error), "error");
    button.disabled = false;
  }
}

export function mountTelegramLogin(root) {
  const container = root?.querySelector?.("[data-tg-login]");
  if (!container || container.dataset.mounted) return;
  container.dataset.mounted = "1";

  const pending = callbackParams();
  if (pending) {
    void completeLogin(pending);
    return;
  }

  const button = document.createElement("button");
  button.type = "button";
  button.className = "button button--ghost";
  button.textContent = "Sign in with Telegram";
  button.addEventListener("click", () => void startLogin(button));
  container.append(button);
}
