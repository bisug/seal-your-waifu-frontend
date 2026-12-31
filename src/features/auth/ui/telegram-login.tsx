import { useEffect, useRef, useState } from "react";
import {
  apiFetch,
  getErrorMessage,
  setSessionToken,
} from "../../../shared/api/client.ts";
import { showToast } from "../../../shared/ui/feedback.ts";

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

export function TelegramLogin() {
  const started = useRef(false);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(() => Boolean(callbackParams()));

  useEffect(() => {
    const data = callbackParams();
    if (!data || started.current) return;
    started.current = true;
    setPending(true);
    void (async () => {
      try {
        const result: any = await apiFetch("/telegram_login/callback", {
          method: "POST",
          body: JSON.stringify(data),
        });
        if (!result?.token) throw new Error("Login failed.");
        setSessionToken(result.token);
        clearCallbackParams();
        globalThis.location?.reload?.();
      } catch (error) {
        showToast(getErrorMessage(error), "error");
        setPending(false);
      }
    })();
  }, []);

  async function startLogin() {
    if (busy) return;
    setBusy(true);
    try {
      const data: any = await apiFetch("/telegram_login/start");
      if (!data?.url) throw new Error("Telegram login is unavailable.");
      globalThis.location?.assign?.(data.url);
    } catch (error) {
      showToast(getErrorMessage(error), "error");
      setBusy(false);
    }
  }

  if (pending) return <div className="tg-login" data-tg-login />;

  return (
    <div className="tg-login" data-tg-login>
      <button
        type="button"
        className="button button--ghost"
        onClick={() => void startLogin()}
        disabled={busy}
      >
        Sign in with Telegram
      </button>
    </div>
  );
}
