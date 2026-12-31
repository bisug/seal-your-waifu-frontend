import { createRoot, type Root } from "react-dom/client";
import { apiFetch, getErrorMessage } from "../../../shared/api/client.ts";
import { refreshUser } from "../../../shared/auth/session.ts";
import { tgHaptic, tgSelection } from "../../../shared/telegram/mini-app.ts";
import { ProgressBar } from "../../../shared/ui/common.tsx";
import {
  formatDex,
  pokemonSprite,
  typeBadges,
} from "../model/pokemon-meta.tsx";

const STAT_ROWS = [
  ["HP", "hp"],
  ["Attack", "atk"],
  ["Defense", "def"],
  ["Sp. Atk", "spatk"],
  ["Sp. Def", "spdef"],
  ["Speed", "spd"],
] as const;

let activeDex: number | null = null;
let activeData: any = null;
let requestId = 0;
let controller: AbortController | null = null;
let shiny = false;
let busy = false;
let statusMessage = "";
let callbacks: { onChanged?: (dex: number) => void } = {};
let audio: HTMLAudioElement | null = null;
let root: Root | null = null;
let boundDialog: HTMLDialogElement | null = null;

function dialogEl() {
  return globalThis.document?.getElementById(
    "pokemon-detail",
  ) as HTMLDialogElement | null;
}
function containerEl(dialog = dialogEl()) {
  return (
    (dialog?.querySelector?.("[data-poke-detail]") as HTMLElement | null) ??
    null
  );
}
function titleCase(value: unknown) {
  return String(value ?? "")
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}
function generationLabel(value: unknown) {
  const rawValue = String(value ?? "").trim();
  if (!rawValue) return "";
  const num = rawValue.replace(/^generation[-_]/i, "");
  return `Gen ${num.toUpperCase()}`;
}
function ensureRoot() {
  const container = containerEl();
  if (!container) return null;
  if (!root) root = createRoot(container);
  return root;
}
function paint(node: React.ReactNode) {
  ensureRoot()?.render(node);
}

function CloseButton() {
  return (
    <div className="poke-detail-top">
      <button
        type="button"
        className="icon-button"
        data-poke-close
        aria-label="Close Pokemon details"
      >
        ×
      </button>
    </div>
  );
}

function Loading({ dex }: { dex: number }) {
  return (
    <>
      <CloseButton />
      <div className="poke-detail-loading" aria-busy="true">
        <progress
          className="loading-spinner"
          aria-label="Loading Pokemon details"
        ></progress>
        <p className="loading-note" role="status">
          Loading #{formatDex(dex)}…
        </p>
      </div>
    </>
  );
}

function ErrorView({ message }: { message: string }) {
  return (
    <>
      <CloseButton />
      <div className="empty-state">
        <h2 id="pokemon-detail-title" className="empty-title">
          Could not load Pokemon
        </h2>
        <p className="empty-message">{message}</p>
        <button type="button" className="button" data-poke-retry>
          Try again
        </button>
      </div>
    </>
  );
}

function Facts({ data }: { data: any }) {
  const facts: Array<[string, string, boolean?]> = [];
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
      (ability: any) =>
        `${titleCase(ability?.name)}${ability?.is_hidden ? " (hidden)" : ""}`,
    )
    .join(", ");
  if (abilities) facts.push(["Abilities", abilities]);
  if (!facts.length) return null;
  return (
    <section className="poke-detail-section" aria-label="Pokemon facts">
      <h3>Facts</h3>
      <dl className="poke-facts">
        {facts.map(([label, value]) => (
          <div
            className={`poke-fact ${label === "Abilities" || label === "Egg groups" ? "poke-fact--wide" : ""}`}
            key={label}
          >
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Stats({ data }: { data: any }) {
  const stats = data.base_stats ?? {};
  return (
    <section className="poke-detail-section" aria-label="Base stats">
      <h3>Base stats</h3>
      <div className="stat-bars">
        {STAT_ROWS.map(([label, key]) => {
          const value = Number(stats[key] ?? 0);
          const percent = Math.max(
            0,
            Math.min(100, Math.round((value / 255) * 100)),
          );
          return (
            <div className="stat-bar-row" key={key}>
              <span className="stat-bar-label">{label}</span>
              <strong className="stat-bar-value">{stats[key] ?? "-"}</strong>
              <span className="stat-bar-track" aria-hidden="true">
                <span style={{ inlineSize: `${percent}%` }}></span>
              </span>
            </div>
          );
        })}
      </div>
      <p className="poke-note">
        Total: <strong className="font-mono">{data.base_total ?? "-"}</strong>
      </p>
    </section>
  );
}

function Evolution({ data }: { data: any }) {
  const line = Array.isArray(data.evolution_line) ? data.evolution_line : [];
  if (line.length <= 1) {
    return (
      <section className="poke-detail-section" aria-label="Evolution line">
        <h3>Evolution</h3>
        <p className="poke-note">This Pokemon does not evolve.</p>
      </section>
    );
  }
  const branching = (data.next_evolutions?.length ?? 0) > 1;
  return (
    <section className="poke-detail-section" aria-label="Evolution line">
      <h3>Evolution</h3>
      {data.evolve_level ? (
        <p className="poke-note">
          Evolves at Lv.{data.evolve_level}
          {branching
            ? ". Branching line: a random unowned form is picked."
            : ""}
        </p>
      ) : null}
      <ol className="evo-line">
        {line.map((item: any) => {
          const current =
            Boolean(item.is_current) || Number(item.dex) === Number(data.dex);
          return (
            <li className="evo-item" key={String(item.dex)}>
              <button
                type="button"
                className={`evo-card ${current ? "evo-card--current" : ""}`}
                data-poke-evo={item.dex}
                aria-current={current ? "true" : "false"}
              >
                <img
                  src={pokemonSprite(item)}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
                <span className="evo-dex font-mono">
                  #{formatDex(item.dex)}
                </span>
                <span className="evo-name">{item.name}</span>
                <span className="text-meta">
                  {current ? "Viewing" : item.owned ? "Owned" : "Not caught"}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Moves({ data }: { data: any }) {
  const moves = Array.isArray(data.moves) ? data.moves : [];
  if (!moves.length) return null;
  return (
    <section className="poke-detail-section" aria-label="Moves">
      <h3>Moves</h3>
      <ul className="poke-moves">
        {moves.map((move: any) => (
          <li className="poke-move" key={String(move)}>
            {titleCase(move)}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Detail({ data }: { data: any }) {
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
  const level = Number(data.level || 1);
  const xp = Number(data.xp || 0);
  const xpNeeded = Math.max(1, Number(data.xp_needed || level * 100));

  return (
    <>
      <CloseButton />
      <div className="poke-detail-hero">
        <div className="poke-detail-art">
          <img
            data-poke-art
            src={image}
            alt={`${shiny ? "Shiny artwork" : "Artwork"} of ${name}`}
            fetchPriority="high"
            decoding="async"
            referrerPolicy="no-referrer"
          />
          {data.shiny_img ? (
            <button
              type="button"
              className="button button--ghost poke-detail-shiny"
              data-poke-shiny
              aria-pressed={shiny ? "true" : "false"}
            >
              {shiny ? "Standard" : "Shiny"}
            </button>
          ) : null}
        </div>
        <div className="poke-detail-summary">
          <p className="preview-kicker">
            #{formatDex(data.dex)}
            {gen ? ` · ${gen}` : ""}
          </p>
          <h2 id="pokemon-detail-title" className="poke-detail-title">
            {name}
          </h2>
          {data.desc ? <p className="poke-genus">{data.desc}</p> : null}
          <div className="poke-types">{typeBadges(data.types)}</div>
          {tags.length ? (
            <div className="poke-flags">
              {tags.map((tag) => (
                <span className="poke-tag" key={tag}>
                  {tag}
                </span>
              ))}
            </div>
          ) : null}
          {data.owned ? (
            <div className="poke-owned-panel">
              <div className="poke-owned-head">
                <span>Your Pokemon</span>
                <strong>Lv.{level}</strong>
              </div>
              <ProgressBar
                current={xp}
                total={xpNeeded}
                label={`${xp} / ${xpNeeded} XP`}
              />
              <button
                type="button"
                className={`button ${data.is_active ? "button--ghost" : ""}`}
                data-poke-set-active
                disabled={Boolean(data.is_active) || busy}
              >
                {data.is_active
                  ? "Active partner"
                  : busy
                    ? "Saving…"
                    : "Set as active partner"}
              </button>
            </div>
          ) : (
            <div className="poke-owned-panel">
              <p className="poke-note">
                Not caught yet. Win a wild spawn guess in a group chat to claim
                it.
              </p>
            </div>
          )}
          <div className="poke-detail-actions">
            {data.cry ? (
              <button
                type="button"
                className="button button--ghost"
                data-poke-cry
              >
                Play cry
              </button>
            ) : null}
          </div>
          <p
            className="poke-status"
            data-poke-status
            role="status"
            aria-live="polite"
          >
            {statusMessage}
          </p>
        </div>
      </div>
      {flavor ? <p className="poke-flavor">{flavor}</p> : null}
      <Stats data={data} />
      <Facts data={data} />
      <Evolution data={data} />
      <Moves data={data} />
    </>
  );
}

function renderCurrent() {
  if (!activeData) {
    if (activeDex != null) paint(<Loading dex={activeDex} />);
    return;
  }
  paint(<Detail data={activeData} />);
}

function syncActivationUi() {
  // Re-render to update busy/status/active state.
  renderCurrent();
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
  const button = dialogEl()?.querySelector?.(
    "[data-poke-cry]",
  ) as HTMLButtonElement | null;
  if (button) {
    button.disabled = false;
    button.textContent = "Play cry";
  }
}

function playCry() {
  if (!activeData?.cry) return;
  stopCry();
  const button = dialogEl()?.querySelector?.(
    "[data-poke-cry]",
  ) as HTMLButtonElement | null;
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
  renderCurrent();
}

async function load(dex: number) {
  const id = ++requestId;
  controller?.abort();
  controller = new AbortController();
  activeDex = Number(dex);
  activeData = null;
  shiny = false;
  busy = false;
  statusMessage = "";
  stopCry();
  paint(<Loading dex={activeDex} />);
  try {
    const data = await apiFetch(`/pokemon/${activeDex}`, {
      signal: controller.signal,
    });
    if (id !== requestId) return;
    activeData = data;
    if (!data.shiny_img) shiny = false;
    renderCurrent();
  } catch (error: any) {
    if (id !== requestId) return;
    paint(<ErrorView message={getErrorMessage(error)} />);
  }
}

function bindDialog(dialog: HTMLDialogElement) {
  if (boundDialog === dialog) return;
  boundDialog = dialog;
  dialog.addEventListener("click", (event) => {
    const target = (event.target as HTMLElement | null)?.closest?.(
      "[data-poke-close],[data-poke-retry],[data-poke-shiny],[data-poke-set-active],[data-poke-evo],[data-poke-cry]",
    ) as HTMLElement | null;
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
      const nextDex = Number((target as any).dataset.pokeEvo);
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
    root?.render(null);
  });
}

export function openPokemonDetail(
  dex: number,
  options: { onChanged?: (dex: number) => void } = {},
) {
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
