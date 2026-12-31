// @ts-nocheck
import {
  config,
  getSessionToken,
  invalidateQueries,
  secureInit,
} from "../../shared/api/client.ts";
import { html, raw, render } from "../../shared/lib/dom.ts";
import { createResource as createDataResource } from "../../shared/api/resource.ts";
import { tgSelection } from "../../shared/telegram/mini-app.ts";
import { errorState } from "../../entities/character/ui/cards.ts";
import { formatNumber } from "../../shared/lib/utils.ts";

const METRICS = [
  ["harem", "Archive"],
  ["shards", "Coins"],
  ["level", "Level"],
  ["guesses", "Intel"],
];

function displayName(user, index) {
  const name = (user.full_name || user.first_name || "").trim();
  if (name && name.toLowerCase() !== "user") return name;
  if (user.username) return user.username;
  return `Operator ${String(user.id || index + 1)
    .slice(-4)
    .toUpperCase()}`;
}

function wsUrl() {
  const base =
    config.API_BASE ||
    `${globalThis.window?.location?.protocol ?? "https:"}//${globalThis.window?.location?.host ?? ""}`;
  return `${base.replace(/^http/, "ws").replace(/\/$/, "")}/api/${config.API_PREFIX}/ws/leaderboard`;
}

export function mountLeaderboard(root, { user }) {
  let metric = "harem";
  let visible = 50;
  let live = false;
  let disposed = false;
  let socket = null;
  let reconnectAttempts = 0;
  let reconnectTimer = null;
  let cooldownTimer = null;
  let lastRefresh = 0;
  let resource = null;

  function buildResource() {
    if (resource) resource.destroy();
    resource = createDataResource(`/leaderboard?metric=${metric}`);
    const off = resource.subscribe(() => draw());
    return off;
  }
  let offResource = buildResource();

  function draw() {
    if (disposed || !resource) return;
    const state = resource.getState();
    if (state.error && !state.data) {
      render(
        root,
        html`<section class="page-shell">
          <h1 class="page-title">Leaderboard</h1>
          ${raw(errorState(state.error))}
        </section>`,
      );
      return;
    }
    const rows = (state.data ?? []).slice(0, visible);
    render(
      root,
      html`
        <section class="page-shell">
          <header class="page-header">
            <div>
              <h1 class="page-title">Leaderboard</h1>
              <p class="page-description">
                ${live ? html`<span class="live-dot" role="img" aria-label="Live"></span> Live updates` : "Top collectors"}
              </p>
            </div>
          </header>
          <div class="chip-row">
            ${raw(METRICS.map(([id, label]) => html`<button type="button" class="chip ${metric === id ? "chip--active" : ""}" data-metric="${id}">${label}</button>`).join(""))}
          </div>
          <ol class="leaderboard">
            ${raw(
              rows
                .map(
                  (entry, index) => html`
                    <li
                      class="leader-row ${String(entry.id) === String(user?.id) ? "leader-row--me" : ""}"
                    >
                      <span class="rank font-mono"
                        >${entry.rank ?? index + 1}</span
                      >
                      <span class="leader-name"
                        >${displayName(entry, index)}</span
                      >
                      <strong class="font-mono"
                        >${formatNumber(entry.value ?? 0)}</strong
                      >
                    </li>
                  `,
                )
                .join(""),
            )}
          </ol>
          ${(state.data?.length ?? 0) > visible ? html`<button type="button" class="button button--wide button--ghost" data-action="more">Show more</button>` : ""}
        </section>
      `,
    );
  }

  function scheduleRefresh() {
    const now = Date.now();
    const elapsed = now - lastRefresh;
    if (elapsed >= 2000) {
      lastRefresh = now;
      invalidateQueries([`/leaderboard?metric=${metric}`]);
      void resource.refresh(true).catch(() => {});
      return;
    }
    if (!cooldownTimer) {
      cooldownTimer = globalThis.setTimeout(() => {
        cooldownTimer = null;
        lastRefresh = Date.now();
        invalidateQueries([`/leaderboard?metric=${metric}`]);
        void resource.refresh(true).catch(() => {});
      }, 2000 - elapsed);
    }
  }

  function connect() {
    const token = getSessionToken();
    if (!token || disposed) return;
    try {
      // Backend authenticates in the handshake; a post-open auth message is too late.
      socket = new WebSocket(wsUrl(), [`seal-token.${token}`]);
      socket.onopen = () => {
        if (socket?.readyState === WebSocket.OPEN) {
          live = true;
          reconnectAttempts = 0;
          draw();
        }
      };
      socket.onmessage = (event) => {
        try {
          if (JSON.parse(event.data)?.type === "leaderboard_update")
            scheduleRefresh();
        } catch {
          /* ignore */
        }
      };
      socket.onclose = (event) => {
        live = false;
        draw();
        if (disposed || reconnectAttempts >= 3) return;
        reconnectAttempts += 1;
        const reauth =
          event.code === 4001
            ? secureInit().catch(() => null)
            : Promise.resolve();
        void reauth.then(() => {
          if (!disposed) reconnectTimer = globalThis.setTimeout(connect, 10000);
        });
      };
      socket.onerror = () => socket?.close();
    } catch {
      /* ignore */
    }
  }

  const onClick = (event) => {
    const button = event.target.closest("[data-metric]");
    if (button) {
      tgSelection();
      metric = button.dataset.metric;
      visible = 50;
      offResource();
      offResource = buildResource();
      void resource.refresh().catch(() => {});
      draw();
      return;
    }
    if (event.target.closest('[data-action="more"]')) {
      visible += 50;
      draw();
    }
  };

  root.addEventListener("click", onClick);
  void resource.refresh().catch(() => {});
  draw();
  connect();

  return {
    unmount() {
      disposed = true;
      offResource();
      resource?.destroy();
      root.removeEventListener("click", onClick);
      if (reconnectTimer) globalThis.clearTimeout(reconnectTimer);
      if (cooldownTimer) globalThis.clearTimeout(cooldownTimer);
      socket?.close();
    },
  };
}
