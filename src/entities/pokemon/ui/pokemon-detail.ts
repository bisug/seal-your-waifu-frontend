// @ts-nocheck
import { apiFetch, getErrorMessage } from "../../../shared/api/client.ts";
import { refreshUser } from "../../../shared/auth/session.ts";
import { html, raw, render } from "../../../shared/lib/dom.ts";
import { tgHaptic, tgSelection } from "../../../shared/telegram/mini-app.ts";
import { progressBar } from "../../../shared/ui/common.ts";
import { formatDex, pokemonSprite, typeBadges } from "../model/pokemon-meta.ts";

const STAT_ROWS = [
  ["HP", "hp"],
  ["Attack", "atk"],
  ["Defense", "def"],
  ["Sp. Atk", "spatk"],
  ["Sp. Def", "spdef"],
  ["Speed", "spd"],
];

let activeDex = null;
let activeData = null;
let requestId = 0;
let controller = null;
let shiny = false;
let busy = false;
let statusMessage = "";
let callbacks = {};
let audio = null;

function dialogEl() {
  return globalThis.document?.getElementById("pokemon-detail") ?? null;
}

function containerEl(dialog = dialogEl()) {
  return dialog?.querySelector?.("[data-poke-detail]") ?? null;
}

function titleCase(value) {
  return String(value ?? "")
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function generationLabel(value) {
  const rawValue = String(value ?? "").trim();
  if (!rawValue) return "";
  const num = rawValue.replace(/^generation[-_]/i, "");
  return `Gen ${num.toUpperCase()}`;
}

function closeButton() {
  return html`
    <div class="poke-detail-top">
      <button
        type="button"
        class="icon-button"
        data-poke-close
        aria-label="Close Pokemon details"
      >
        ✕
      </button>
    </div>
  `;
}

function renderLoading(dex) {
  const container = containerEl();
  if (!container) return;
  render(
    container,
    html`
      ${raw(closeButton())}
      <div class="poke-detail-loading" aria-busy="true">
        <progress
          class="loading-spinner"
          aria-label="Loading Pokemon details"
        ></progress>
        <p class="loading-note" role="status">Loading #${formatDex(dex)}…</p>
      </div>
    `,
  );
}

function renderError(message) {
  const container = containerEl();
  if (!container) return;
  render(
    container,
    html`
      ${raw(closeButton())}
      <div class="empty-state">
        <h2 id="pokemon-detail-title" class="empty-title">
          Could not load Pokemon
        </h2>
        <p class="empty-message">${message}</p>
        <button type="button" class="button" data-poke-retry>Try again</button>
      </div>
    `,
  );
}

function factsMarkup(data) {
  const facts = [];
  if (data.height_dm != null)
    facts.push(["Height", `${(Number(data.height_dm) / 10).toFixed(1)} m`]);
  if (data.weight_hg != null)
    facts.push(["Weight", `${(Number(data.weight_hg) / 10).toFixed(1)} kg`]);
  const gen = generationLabel(data.generation);
  if (gen) facts.push(["Generation", gen]);
  if (data.capture_rate != null)
    facts.push(["Capture rate", `${data.capture_rate}`]);
  if (data.growth_rate)
    facts.push(["Growth rate", titleCase(data.growth_rate)]);
  if (data.base_happiness != null)
    facts.push(["Base happiness", `${data.base_happiness}`]);
  const groups = Array.isArray(data.egg_groups)
    ? data.egg_groups.map(titleCase).join(", ")
    : "";
  if (groups) facts.push(["Egg groups", groups]);
  const abilities = (Array.isArray(data.abilities) ? data.abilities : [])
    .map(
      (ability) =>
        `${titleCase(ability?.name)}${ability?.is_hidden ? " (hidden)" : ""}`,
    )
    .join(", ");
  if (abilities) facts.push(["Abilities", abilities]);
  if (!facts.length) return "";
  return html`
    <section class="poke-detail-section" aria-label="Pokemon facts">
      <h3>Facts</h3>
      <dl class="poke-facts">
        ${raw(
          facts
            .map(
              ([label, value]) => html`
                <div
                  class="poke-fact ${label === "Abilities" || label === "Egg groups" ? "poke-fact--wide" : ""}"
                >
                  <dt>${label}</dt>
                  <dd>${value}</dd>
                </div>
              `,
            )
            .join(""),
        )}
      </dl>
    </section>
  `;
}

function statsMarkup(data) {
  const stats = data.base_stats ?? {};
  return html`
    <section class="poke-detail-section" aria-label="Base stats">
      <h3>Base stats</h3>
      <div class="stat-bars">
        ${raw(
          STAT_ROWS.map(([label, key]) => {
            const value = Number(stats[key] ?? 0);
            const percent = Math.max(
              0,
              Math.min(100, Math.round((value / 255) * 100)),
            );
            return html`
              <div class="stat-bar-row">
                <span class="stat-bar-label">${label}</span>
                <strong class="stat-bar-value">${stats[key] ?? "-"}</strong>
                <span class="stat-bar-track" aria-hidden="true"
                  ><span style="inline-size:${percent}%"></span
                ></span>
              </div>
            `;
          }).join(""),
        )}
      </div>
      <p class="poke-note">
        Total: <strong class="font-mono">${data.base_total ?? "-"}</strong>
      </p>
    </section>
  `;
}

function evolutionMarkup(data) {
  const line = Array.isArray(data.evolution_line) ? data.evolution_line : [];
  if (line.length <= 1) {
    return html`
      <section class="poke-detail-section" aria-label="Evolution line">
        <h3>Evolution</h3>
        <p class="poke-note">This Pokemon does not evolve.</p>
      </section>
    `;
  }
  const branching = (data.next_evolutions?.length ?? 0) > 1;
  return html`
    <section class="poke-detail-section" aria-label="Evolution line">
      <h3>Evolution</h3>
      ${data.evolve_level ? html`<p class="poke-note">Evolves at Lv.${data.evolve_level}${branching ? ". Branching line: a random unowned form is picked." : ""}</p>` : ""}
      <ol class="evo-line">
        ${raw(
          line
            .map((item) => {
              const current =
                Boolean(item.is_current) ||
                Number(item.dex) === Number(data.dex);
              return html`
                <li class="evo-item">
                  <button
                    type="button"
                    class="evo-card ${current ? "evo-card--current" : ""}"
                    data-poke-evo="${item.dex}"
                    aria-current="${current ? "true" : "false"}"
                  >
                    <img
                      src="${pokemonSprite(item)}"
                      alt=""
                      loading="lazy"
                      decoding="async"
                    />
                    <span class="evo-dex font-mono"
                      >#${formatDex(item.dex)}</span
                    >
                    <span class="evo-name">${item.name}</span>
                    <span class="text-meta"
                      >${current ? "Viewing" : item.owned ? "Owned" : "Not caught"}</span
                    >
                  </button>
                </li>
              `;
            })
            .join(""),
        )}
      </ol>
    </section>
  `;
}

function movesMarkup(data) {
  const moves = Array.isArray(data.moves) ? data.moves : [];
  if (!moves.length) return "";
  return html`
    <section class="poke-detail-section" aria-label="Moves">
      <h3>Moves</h3>
      <ul class="poke-moves">
        ${raw(moves.map((move) => html`<li class="poke-move">${titleCase(move)}</li>`).join(""))}
      </ul>
    </section>
  `;
}

function ownedPanel(data) {
  if (!data.owned) {
    return html`
      <div class="poke-owned-panel">
        <p class="poke-note">
          Not caught yet. Win a wild spawn guess in a group chat to claim it.
        </p>
      </div>
    `;
  }
  const level = Number(data.level || 1);
  const xp = Number(data.xp || 0);
  const xpNeeded = Math.max(1, Number(data.xp_needed || level * 100));
  return html`
    <div class="poke-owned-panel">
      <div class="poke-owned-head">
        <span>Your Pokemon</span>
        <strong>Lv.${level}</strong>
      </div>
      ${raw(progressBar(xp, xpNeeded, { label: `${xp} / ${xpNeeded} XP` }))}
      <button
        type="button"
        class="button ${data.is_active ? "button--ghost" : ""}"
        data-poke-set-active
        ${data.is_active || busy ? "disabled" : ""}
      >
        ${data.is_active ? "Active partner" : busy ? "Saving…" : "Set as active partner"}
      </button>
    </div>
  `;
}

function renderDetail(data) {
  const container = containerEl();
  if (!container) return;
  const name = data.name ?? `Pokemon #${data.dex}`;
  const image = pokemonSprite(data, { shiny });
  const gen = generationLabel(data.generation);
  const flavor = String(data.flavor_text ?? "")
    .replace(/\s+/g, " ")
    .trim();
  const tags = [
    data.is_legendary ? "Legendary" : "",
    data.is_mythical ? "Mythical" : "",
  ].filter(Boolean);

  render(
    container,
    html`
      ${raw(closeButton())}
      <div class="poke-detail-hero">
        <div class="poke-detail-art">
          <img
            data-poke-art
            src="${image}"
            alt="${shiny ? "Shiny artwork" : "Artwork"} of ${name}"
            fetchpriority="high"
            decoding="async"
            referrerpolicy="no-referrer"
          />
          ${
            data.shiny_img
              ? html`
                  <button
                    type="button"
                    class="button button--ghost poke-detail-shiny"
                    data-poke-shiny
                    aria-pressed="${shiny ? "true" : "false"}"
                  >
                    ${shiny ? "Standard" : "Shiny"}
                  </button>
                `
              : ""
          }
        </div>
        <div class="poke-detail-summary">
          <p class="preview-kicker">
            #${formatDex(data.dex)}${gen ? ` · ${gen}` : ""}
          </p>
          <h2 id="pokemon-detail-title" class="poke-detail-title">${name}</h2>
          ${data.desc ? html`<p class="poke-genus">${data.desc}</p>` : ""}
          <div class="poke-types">${typeBadges(data.types)}</div>
          ${tags.length ? html`<div class="poke-flags">${raw(tags.map((tag) => html`<span class="poke-tag">${tag}</span>`).join(""))}</div>` : ""}
          ${raw(ownedPanel(data))}
          <div class="poke-detail-actions">
            ${data.cry ? html`<button type="button" class="button button--ghost" data-poke-cry>Play cry</button>` : ""}
          </div>
          <p
            class="poke-status"
            data-poke-status
            role="status"
            aria-live="polite"
          >
            ${statusMessage}
          </p>
        </div>
      </div>
      ${flavor ? html`<p class="poke-flavor">${flavor}</p>` : ""}
      ${raw(statsMarkup(data))} ${raw(factsMarkup(data))}
      ${raw(evolutionMarkup(data))} ${raw(movesMarkup(data))}
    `,
  );
}

function syncActivationUi() {
  const dialog = dialogEl();
  if (!dialog) return;
  const button = dialog.querySelector("[data-poke-set-active]");
  if (button && activeData) {
    button.disabled = Boolean(activeData.is_active) || busy;
    button.textContent = activeData.is_active
      ? "Active partner"
      : busy
        ? "Saving…"
        : "Set as active partner";
    button.classList.toggle("button--ghost", Boolean(activeData.is_active));
  }
  const status = dialog.querySelector("[data-poke-status]");
  if (status) status.textContent = statusMessage;
}

function stopCry() {
  if (audio) {
    try {
      audio.pause();
      audio.currentTime = 0;
    } catch {
      /* ignore */
    }
    audio = null;
  }
  const button = dialogEl()?.querySelector?.("[data-poke-cry]");
  if (button) {
    button.disabled = false;
    button.textContent = "Play cry";
  }
}

function playCry() {
  if (!activeData?.cry) return;
  stopCry();
  const button = dialogEl()?.querySelector?.("[data-poke-cry]");
  try {
    const player = new Audio(activeData.cry);
    audio = player;
    if (button) {
      button.disabled = true;
      button.textContent = "Playing…";
    }
    const reset = () => {
      if (audio === player) audio = null;
      if (button?.isConnected) {
        button.disabled = false;
        button.textContent = "Play cry";
      }
    };
    player.addEventListener("ended", reset, { once: true });
    player.addEventListener(
      "error",
      () => {
        reset();
        statusMessage = "Could not play cry.";
        syncActivationUi();
      },
      { once: true },
    );
    player.play().catch(() => {
      reset();
      statusMessage = "Could not play cry.";
      syncActivationUi();
    });
  } catch {
    statusMessage = "Could not play cry.";
    syncActivationUi();
  }
}

async function activatePartner() {
  if (!activeData || !activeData.owned || activeData.is_active || busy) return;
  busy = true;
  statusMessage = "Setting active partner…";
  syncActivationUi();
  try {
    await apiFetch("/pokemon/set_active", {
      method: "POST",
      body: JSON.stringify({ dex: activeData.dex }),
    });
    activeData.is_active = true;
    statusMessage = `${activeData.name} is now your active partner.`;
    try {
      await refreshUser();
    } catch {
      /* ignore */
    }
    tgHaptic("notification", "success");
    callbacks.onChanged?.(activeData.dex);
  } catch (error) {
    statusMessage = getErrorMessage(error);
    tgHaptic("notification", "error");
  } finally {
    busy = false;
    syncActivationUi();
  }
}

function toggleShiny() {
  if (!activeData?.shiny_img) return;
  shiny = !shiny;
  const dialog = dialogEl();
  const image = dialog?.querySelector?.("[data-poke-art]");
  const button = dialog?.querySelector?.("[data-poke-shiny]");
  if (image) {
    image.src = pokemonSprite(activeData, { shiny });
    image.alt = `${shiny ? "Shiny artwork" : "Artwork"} of ${activeData.name ?? "Pokemon"}`;
  }
  if (button) {
    button.setAttribute("aria-pressed", shiny ? "true" : "false");
    button.textContent = shiny ? "Standard" : "Shiny";
  }
}

async function load(dex) {
  const id = ++requestId;
  controller?.abort();
  controller = new AbortController();
  activeDex = Number(dex);
  activeData = null;
  shiny = false;
  busy = false;
  statusMessage = "";
  stopCry();
  renderLoading(activeDex);
  try {
    const data = await apiFetch(`/pokemon/${activeDex}`, {
      signal: controller.signal,
    });
    if (id !== requestId) return;
    activeData = data;
    if (!data.shiny_img) shiny = false;
    renderDetail(data);
  } catch (error) {
    if (id !== requestId) return;
    renderError(getErrorMessage(error));
  }
}

function bindDialog(dialog) {
  if (dialog.dataset.pokeBound) return;
  dialog.dataset.pokeBound = "1";
  dialog.addEventListener("click", (event) => {
    const target = event.target.closest?.(
      "[data-poke-close],[data-poke-retry],[data-poke-shiny],[data-poke-set-active],[data-poke-evo],[data-poke-cry]",
    );
    if (!target) {
      if (event.target === dialog) dialog.close();
      return;
    }
    tgSelection();
    if (target.matches("[data-poke-close]")) {
      dialog.close();
      return;
    }
    if (target.matches("[data-poke-retry]")) {
      if (activeDex != null) void load(activeDex);
      return;
    }
    if (target.matches("[data-poke-shiny]")) {
      toggleShiny();
      return;
    }
    if (target.matches("[data-poke-set-active]")) {
      void activatePartner();
      return;
    }
    if (target.matches("[data-poke-cry]")) {
      playCry();
      return;
    }
    if (target.matches("[data-poke-evo]")) {
      const nextDex = Number(target.dataset.pokeEvo);
      if (Number.isFinite(nextDex) && nextDex > 0) {
        void load(nextDex);
        containerEl(dialog)?.scrollTo?.({ top: 0 });
      }
    }
  });
  dialog.addEventListener("close", () => {
    requestId += 1;
    controller?.abort();
    controller = null;
    stopCry();
    activeDex = null;
    activeData = null;
    shiny = false;
    busy = false;
    statusMessage = "";
    callbacks = {};
  });
}

export function openPokemonDetail(dex, options = {}) {
  const dialog = dialogEl();
  if (!dialog) return;
  bindDialog(dialog);
  callbacks = options;
  if (!dialog.open) {
    dialog.showModal();
    tgHaptic("light");
  }
  void load(Number(dex));
}
