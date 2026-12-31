// @ts-nocheck
import { apiFetch, getErrorMessage } from "../../shared/api/client.ts";
import { getCurrentUser, refreshUser } from "../../shared/auth/session.ts";
import { html, raw, render } from "../../shared/lib/dom.ts";
import { tgHaptic, tgSelection } from "../../shared/telegram/mini-app.ts";
import { showToast } from "../../shared/ui/feedback.ts";
import { emptyState } from "../../entities/character/ui/cards.ts";
import { sectionHeader, statTile } from "../../shared/ui/common.ts";
import { formatNumber } from "../../shared/lib/utils.ts";

const FUSE_TIERS = ["common", "gold", "void", "rare", "legendary"];
const TIER_LABELS = {
  common: "Common",
  gold: "Golden",
  void: "Void",
  rare: "Rare",
  legendary: "Legendary",
  celestial: "Celestial",
};
const NEXT_TIER = {
  common: "gold",
  gold: "void",
  void: "rare",
  rare: "legendary",
  legendary: "celestial",
};
const LEGACY_TIERS = {
  1: "gold",
  2: "void",
  3: "rare",
  4: "legendary",
  5: "celestial",
};

function normalizeTier(raw) {
  const value = String(raw ?? "common").toLowerCase();
  return LEGACY_TIERS[value] ?? (TIER_LABELS[value] ? value : "common");
}

export function remainingMinutes(egg, now) {
  if (egg.hatch_time && now) {
    const time = new Date(egg.hatch_time).getTime();
    if (Number.isFinite(time))
      return Math.max(0, Math.ceil((time - now) / 60000));
  }
  return Math.max(0, Number(egg.remaining_mins || 0));
}

export function remainingSeconds(egg, now) {
  if (egg.hatch_time && now) {
    const time = new Date(egg.hatch_time).getTime();
    if (Number.isFinite(time))
      return Math.max(0, Math.ceil((time - now) / 1000));
  }
  return Math.max(0, Math.round(Number(egg.remaining_mins || 0) * 60));
}

export function formatRemaining(seconds) {
  const total = Math.max(0, Math.ceil(Number(seconds) || 0));
  if (total <= 0) return "Ready";
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${String(secs).padStart(2, "0")}s`;
  return `${secs}s`;
}

function decorate(user, now) {
  return (user?.eggs ?? []).map((egg, index) => {
    const mins = remainingMinutes(egg, now);
    const seconds = remainingSeconds(egg, now);
    const incubating = egg.status === "incubating";
    const tier = normalizeTier(egg.tier);
    const waitMin = Number(egg.wait_min || egg.incubation_minutes || 0);
    const totalSeconds = Math.max(1, waitMin * 60);
    const progress = incubating
      ? seconds <= 0
        ? 100
        : Math.max(
            0,
            Math.min(
              100,
              Math.round(((totalSeconds - seconds) / totalSeconds) * 100),
            ),
          )
      : 0;
    return {
      ...egg,
      index,
      tier,
      tierLabel: TIER_LABELS[tier] ?? "Common",
      remaining: mins,
      remainingSeconds: seconds,
      progress,
      waitMin,
      isReady: incubating && seconds <= 0,
      isIncubating: incubating && seconds > 0,
      isFresh: egg.status === "fresh",
    };
  });
}

function formatPrice(value) {
  return `${formatNumber(Number(value) || 0)} Coins`;
}

function readySignature(eggs) {
  return eggs
    .filter((egg) => egg.isReady)
    .map((egg) => String(egg.id ?? ""))
    .sort()
    .join(",");
}

export function mountHatchery(root) {
  let now = Date.now();
  let busy = null;
  let disposed = false;
  let lastReady = "";

  async function act(path, message) {
    busy = path;
    draw();
    try {
      const result = await apiFetch(path, { method: "POST" });
      showToast(result?.message ?? message, "success");
      await refreshUser();
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      busy = null;
      draw();
    }
  }

  async function hatchOne(egg) {
    if (!egg.id || busy) return;
    busy = `hatch:${egg.id}`;
    draw();
    try {
      const result = await apiFetch(`/eggs/hatch/${egg.id}`, {
        method: "POST",
      });
      const name = result?.character?.name;
      tgHaptic("notification", "success");
      showToast(name ? `Hatched ${name}!` : "Egg hatched!", "success");
      await refreshUser();
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      busy = null;
      draw();
    }
  }

  async function hatchAll(ready) {
    if (!ready.length || busy) return;
    busy = "hatch_all";
    draw();
    tgHaptic("notification", "success");
    const names = [];
    const errors = [];
    for (const egg of ready) {
      if (!egg.id) continue;
      try {
        const result = await apiFetch(`/eggs/hatch/${egg.id}`, {
          method: "POST",
        });
        if (result?.character?.name) names.push(result.character.name);
      } catch (error) {
        errors.push(getErrorMessage(error));
      }
    }
    busy = null;
    if (names.length) {
      const suffix = errors.length ? ` (${errors.length} failed)` : "";
      showToast(
        `Hatched ${names.length}: ${names.join(", ")}${suffix}`,
        errors.length ? "info" : "success",
      );
    } else {
      showToast(errors[0] ?? "No eggs could be hatched.", "error");
    }
    await refreshUser();
    draw();
  }

  async function autoIncubate(fresh, slots) {
    if (!slots || !fresh.length || busy) return;
    busy = "auto_incubate";
    draw();
    tgSelection();
    let count = 0;
    const errors = [];
    for (const egg of fresh.slice(0, slots)) {
      if (!egg.id) continue;
      try {
        await apiFetch(`/eggs/incubate/${egg.id}`, { method: "POST" });
        count += 1;
      } catch (error) {
        errors.push(getErrorMessage(error));
      }
    }
    busy = null;
    if (count)
      showToast(
        `Started incubation for ${count} egg${count > 1 ? "s" : ""}.`,
        "success",
      );
    else showToast(errors[0] ?? "No eggs could be incubated.", "error");
    await refreshUser();
    draw();
  }

  function progressMarkup(egg) {
    const id = String(egg.id ?? "");
    return html`
      <div class="egg-progress">
        <div
          class="egg-progress-track"
          role="progressbar"
          aria-label="${egg.name ?? "Egg"} incubation progress"
          aria-valuemin="0"
          aria-valuemax="100"
          aria-valuenow="${egg.progress}"
          data-egg-progress="${id}"
        >
          <span style="transform: scaleX(${egg.progress / 100})"></span>
        </div>
        <div class="egg-progress-meta">
          <span data-remaining="${id}"
            >${egg.isReady ? "Ready to hatch" : formatRemaining(egg.remainingSeconds)}</span
          >
          <span data-progress-label="${id}">${egg.progress}%</span>
        </div>
      </div>
    `;
  }

  function eggCard(egg, slots) {
    const wait = Number(egg.wait_min || egg.incubation_minutes || 0);
    const base = Number(
      egg.base_wait_min || egg.incubation_base_minutes || wait,
    );
    const boosted = wait > 0 && base > wait;
    const id = egg.id ?? "";
    const disabled = !id || Boolean(busy);
    const actions = [];
    if (egg.isFresh) {
      actions.push(
        html`<button
          type="button"
          class="button button--small"
          data-egg="incubate"
          data-id="${id}"
          ${disabled || slots <= 0 ? "disabled" : ""}
        >
          Incubate
        </button>`,
      );
      if (egg.is_corrupted) {
        actions.push(
          html`<button
            type="button"
            class="button button--small button--ghost"
            data-egg="purify"
            data-id="${id}"
            ${disabled ? "disabled" : ""}
          >
            Purify · ${formatPrice(egg.purify_price)}
          </button>`,
        );
      }
      actions.push(
        html`<button
          type="button"
          class="button button--small button--ghost"
          data-egg="sell"
          data-id="${id}"
          ${disabled ? "disabled" : ""}
        >
          Sell · ${formatPrice(egg.sell_price)}
        </button>`,
      );
    }
    if (egg.isReady)
      actions.push(
        html`<button
          type="button"
          class="button button--small"
          data-egg="hatch"
          data-id="${id}"
          ${disabled ? "disabled" : ""}
        >
          Hatch
        </button>`,
      );

    const hint = egg.isReady
      ? "Incubation complete. Hatch it to reveal your character."
      : egg.isFresh && egg.is_corrupted
        ? "Corrupted eggs can explode on hatch. Purify first to make it safe."
        : egg.isFresh && slots <= 0
          ? "All incubators are busy. Hatch a ready egg to free a slot."
          : egg.isFresh
            ? `${wait || 0} min incubation cycle`
            : "";

    return html`
      <article
        class="egg-card ${egg.isReady ? "egg-card--ready" : ""}"
        data-tier="${egg.tier}"
        data-egg-card="${id}"
      >
        <div class="egg-card-icon" aria-hidden="true">
          <svg><use href="#i-egg"></use></svg>
        </div>
        <div class="egg-card-body">
          <div class="egg-card-head">
            <h3 class="egg-card-name">${egg.name ?? "Egg"}</h3>
            <span class="egg-tier" data-tier="${egg.tier}"
              >${egg.tierLabel}</span
            >
          </div>
          <div class="egg-card-chips">
            ${egg.isReady ? html`<span class="chip chip--active">Ready</span>` : ""}
            ${egg.isIncubating ? html`<span class="chip">Incubating</span>` : ""}
            ${boosted ? html`<span class="chip chip--active">Boosted ${wait}/${base}m</span>` : ""}
            ${egg.is_corrupted ? html`<span class="chip chip--danger">Corrupted</span>` : ""}
          </div>
          ${egg.isIncubating || egg.isReady ? raw(progressMarkup(egg)) : html`<p class="egg-card-hint">${hint}</p>`}
        </div>
        ${actions.length ? html`<div class="egg-card-actions">${raw(actions.join(""))}</div>` : ""}
      </article>
    `;
  }

  function fusionPanel(fresh) {
    const groups = FUSE_TIERS.map((tier) => ({
      tier,
      count: fresh.filter((egg) => egg.tier === tier && !egg.is_corrupted)
        .length,
      next: NEXT_TIER[tier],
    })).filter((group) => group.count > 0);
    if (!groups.length) return "";
    return html`
      <section class="egg-section">
        <h2 class="section-title">Fusion</h2>
        <p class="page-description">
          Combine 3 clean fresh eggs of the same tier into one egg of the next
          tier.
        </p>
        <div class="fusion-grid">
          ${raw(
            groups
              .map((group) => {
                const ready = group.count >= 3 && !busy;
                return html`
                  <article class="fusion-card">
                    <div class="fusion-head">
                      <span class="egg-tier" data-tier="${group.tier}"
                        >${TIER_LABELS[group.tier]}</span
                      >
                      <span class="text-meta font-mono"
                        >${group.count} / 3</span
                      >
                    </div>
                    <p class="fusion-hint">
                      Next: ${TIER_LABELS[group.next]} Egg
                    </p>
                    <button
                      type="button"
                      class="button button--small ${group.count >= 3 ? "" : "button--ghost"}"
                      data-fuse="${group.tier}"
                      ${ready ? "" : "disabled"}
                    >
                      Fuse 3
                    </button>
                  </article>
                `;
              })
              .join(""),
          )}
        </div>
      </section>
    `;
  }

  function draw() {
    if (disposed) return;
    const user = getCurrentUser();
    const eggs = decorate(user, now);
    const ready = eggs.filter((egg) => egg.isReady);
    const incubating = eggs.filter((egg) => egg.isIncubating);
    const fresh = eggs.filter((egg) => egg.isFresh);
    const others = eggs.filter(
      (egg) => !egg.isReady && !egg.isIncubating && !egg.isFresh,
    );
    const totalSlots = Math.max(1, Number(user?.stats?.incubation_slots ?? 1));
    const occupied = incubating.length + ready.length;
    const slots = Math.max(0, totalSlots - occupied);
    const section = (title, items) =>
      items.length
        ? html`<section class="egg-section">
            <h2 class="section-title">${title}</h2>
            <div class="egg-list">
              ${raw(items.map((egg) => eggCard(egg, slots)).join(""))}
            </div>
          </section>`
        : "";

    render(
      root,
      html`
        <section class="page-shell page-shell--narrow">
          ${raw(sectionHeader("Incubation", "Incubate eggs, hatch characters and fuse duplicates"))}
          <section class="incubation-overview" aria-label="Incubator status">
            <div class="incubation-overview-head">
              <div>
                <h2 class="section-title">Incubators</h2>
                <p class="text-meta">${occupied} of ${totalSlots} in use</p>
              </div>
              <div
                class="incubation-slot-row"
                role="img"
                aria-label="${occupied} of ${totalSlots} incubators in use"
              >
                ${raw(
                  Array.from({ length: totalSlots }, (_, index) => {
                    const state =
                      index < ready.length
                        ? "ready"
                        : index < occupied
                          ? "active"
                          : "free";
                    return `<span class="incubation-slot incubation-slot--${state}" aria-hidden="true"><svg><use href="#i-egg"></use></svg></span>`;
                  }).join(""),
                )}
              </div>
            </div>
            <div class="stat-grid">
              ${raw(statTile("Ready", ready.length))}
              ${raw(statTile("Incubating", `${incubating.length} / ${totalSlots}`))}
              ${raw(statTile("Fresh", fresh.length))}
              ${raw(statTile("Free slots", slots))}
            </div>
            ${
              ready.length || (slots && fresh.length)
                ? html`
                    <div class="button-row">
                      ${ready.length ? html`<button type="button" class="button" data-action="hatch-all" ${busy ? "disabled" : ""}>Hatch all (${ready.length})</button>` : ""}
                      ${slots && fresh.length ? html`<button type="button" class="button button--ghost" data-action="auto-incubate" ${busy ? "disabled" : ""}>Auto incubate</button>` : ""}
                    </div>
                  `
                : ""
            }
          </section>
          ${raw(fusionPanel(fresh))}
          ${
            eggs.length
              ? raw(
                  section("Ready to hatch", ready) +
                    section("Incubating", incubating) +
                    section("Fresh eggs", fresh) +
                    section("Other", others),
                )
              : raw(
                  emptyState(
                    "No eggs yet",
                    "Hunt in the group chat or claim daily rewards to find eggs.",
                  ),
                )
          }
        </section>
      `,
    );
    lastReady = readySignature(eggs);
  }

  const onClick = (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "hatch-all") {
      void hatchAll(
        decorate(getCurrentUser(), now).filter((egg) => egg.isReady),
      );
      return;
    }
    if (action === "auto-incubate") {
      const user = getCurrentUser();
      const eggs = decorate(user, now);
      const slots = Math.max(
        0,
        Number(user?.stats?.incubation_slots ?? 1) -
          eggs.filter((e) => e.isIncubating || e.isReady).length,
      );
      void autoIncubate(
        eggs.filter((egg) => egg.isFresh && !egg.is_corrupted),
        slots,
      );
      return;
    }
    const fuse = event.target.closest("[data-fuse]");
    if (fuse) {
      void act(`/eggs/fuse/${fuse.dataset.fuse}`, "Eggs fused.");
      return;
    }
    const egg = event.target.closest("[data-egg]");
    if (!egg) return;
    tgSelection();
    const kind = egg.dataset.egg;
    if (kind === "hatch") {
      const target = decorate(getCurrentUser(), now).find(
        (item) => String(item.id) === egg.dataset.id,
      );
      if (target) void hatchOne(target);
      return;
    }
    const routes = {
      incubate: `/eggs/incubate/${egg.dataset.id}`,
      purify: `/eggs/purify/${egg.dataset.id}`,
      sell: `/eggs/sell/${egg.dataset.id}`,
    };
    if (routes[kind]) void act(routes[kind], "Done.");
  };

  root.addEventListener("click", onClick);
  const timer = globalThis.setInterval(() => {
    if (disposed) return;
    now = Date.now();
    const eggs = decorate(getCurrentUser(), now);
    if (readySignature(eggs) !== lastReady) {
      draw();
      return;
    }
    for (const label of root.querySelectorAll("[data-remaining]")) {
      const egg = eggs.find(
        (item) => String(item.id) === label.dataset.remaining,
      );
      if (egg)
        label.textContent = egg.isReady
          ? "Ready to hatch"
          : formatRemaining(egg.remainingSeconds);
    }
    for (const bar of root.querySelectorAll("[data-egg-progress]")) {
      const egg = eggs.find(
        (item) => String(item.id) === bar.dataset.eggProgress,
      );
      if (!egg) continue;
      bar.setAttribute("aria-valuenow", String(egg.progress));
      const fill = bar.querySelector("span");
      if (fill) fill.style.transform = `scaleX(${egg.progress / 100})`;
    }
    for (const label of root.querySelectorAll("[data-progress-label]")) {
      const egg = eggs.find(
        (item) => String(item.id) === label.dataset.progressLabel,
      );
      if (egg) label.textContent = `${egg.progress}%`;
    }
  }, 1000);

  draw();

  return {
    unmount() {
      disposed = true;
      globalThis.clearInterval(timer);
      root.removeEventListener("click", onClick);
    },
  };
}
