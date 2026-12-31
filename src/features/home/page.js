import { html, raw, render } from "../../shared/lib/dom.js";
import { progressBar } from "../../shared/ui/common.js";
import {
  cdnUrl,
  FALLBACK_IMAGE,
  formatNumber,
  getPokemonSpriteFallback,
} from "../../shared/lib/utils.js";

function isEggReady(egg, now) {
  if (egg?.status !== "incubating") return false;
  const hatch = egg.hatch_time ? new Date(egg.hatch_time).getTime() : NaN;
  if (Number.isFinite(hatch)) return hatch <= now;
  return Number(egg.remaining_mins ?? 1) <= 0;
}

const QUICK_ACTIONS = [
  ["incubation", "Incubation", "Incubate, hatch and fuse eggs", "i-egg"],
  ["quests", "Tasks", "Daily and weekly missions", "i-list"],
  ["pass", "Season Pass", "Tier rewards and progress", "i-award"],
  ["trading", "Trading", "Swap characters", "i-swap"],
  ["shop", "Market", "Buy with Coins", "i-store"],
  ["leaderboard", "Leaderboard", "Top collectors", "i-trophy"],
];

export function renderProfile(root, user) {
  if (!user) return;
  const stats = user.stats ?? {};
  const eggs = user.eggs ?? [];
  const now = Date.now();
  const readyEggs = eggs.filter((egg) => isEggReady(egg, now)).length;
  const activeIncubations = Number(
    stats.active_incubations ??
      eggs.filter((egg) => egg.status === "incubating").length,
  );
  const slots = Math.max(1, Number(stats.incubation_slots ?? 1));
  const level = Number(stats.level ?? 1);
  const xpCurrent = Number(stats.xp_current ?? 0);
  const xpNeeded = Math.max(1, Number(stats.xp_needed ?? 1));
  const streak = Number(stats.streak ?? 0);
  const total = Number(stats.total_characters ?? 0);
  const unique = Number(stats.unique_characters ?? 0);
  const percent = Math.max(
    0,
    Math.min(100, Number(stats.collection_percent ?? 0)),
  );
  const rank = stats.rank ? `#${stats.rank}` : "Unranked";
  const percentile = Number(stats.percentile);
  const name = user.first_name || "trainer";
  const initial = name.trim().charAt(0).toUpperCase() || "S";
  const title = user.titles?.current || "Collector";
  const partner = user.current_pokemon ?? null;
  const partnerSrc = partner
    ? cdnUrl(partner.img) ||
      getPokemonSpriteFallback(partner.dex) ||
      FALLBACK_IMAGE
    : "";
  const meta = [
    `Level ${level}`,
    rank,
    Number.isFinite(percentile) && percentile > 0 ? `Top ${percentile}%` : "",
    streak > 0 ? `${streak}-day streak` : "",
  ]
    .filter(Boolean)
    .join(" • ");

  render(
    root,
    html`
      <section class="page-shell home-shell">
        <header class="home-hero">
          <div class="home-identity">
            <span class="home-avatar" aria-hidden="true">
              ${
                user.avatar
                  ? html`<img
                      src="${user.avatar}"
                      alt=""
                      loading="lazy"
                      decoding="async"
                      referrerpolicy="no-referrer"
                    />`
                  : initial
              }
            </span>
            <div class="home-identity-text">
              <p class="home-kicker">${title}</p>
              <h1 class="page-title home-name">Hello, ${name}</h1>
              <p class="home-meta">${meta}</p>
            </div>
          </div>
          ${raw(progressBar(xpCurrent, xpNeeded, { label: `Level ${level} progress` }))}
        </header>

        <h2 class="section-title">At a glance</h2>
        <div class="home-bento">
          <article
            class="home-tile home-tile--feature home-tile--wide home-tile--half"
          >
            <div class="home-tile-head">
              <span class="home-tile-label">Coins</span>
              <span class="home-tile-icon" aria-hidden="true"
                ><svg><use href="#i-store"></use></svg
              ></span>
            </div>
            <p class="home-value font-mono">
              ${formatNumber(user.balance ?? 0)}
            </p>
            <p class="home-tile-hint">Earned from hunts and tasks</p>
            <button type="button" class="home-link" data-nav="shop">
              Open market
            </button>
          </article>

          <article class="home-tile home-tile--wide home-tile--half">
            <div class="home-tile-head">
              <span class="home-tile-label">Collection</span>
              <span class="home-tile-icon" aria-hidden="true"
                ><svg><use href="#i-grid"></use></svg
              ></span>
            </div>
            <p class="home-value font-mono">${formatNumber(total)}</p>
            <p class="home-tile-hint">${formatNumber(unique)} unique</p>
            ${raw(progressBar(percent, 100, { label: `${percent}% complete`, showValue: false }))}
            <button type="button" class="home-link" data-nav="gallery">
              Browse gallery
            </button>
          </article>

          <article class="home-tile home-tile--full">
            <div class="home-tile-head">
              <span class="home-tile-label">Incubation</span>
              <span class="home-tile-icon" aria-hidden="true"
                ><svg><use href="#i-egg"></use></svg
              ></span>
            </div>
            <p class="home-value font-mono">${activeIncubations} / ${slots}</p>
            <p class="home-tile-hint">
              ${readyEggs ? `${readyEggs} ready to hatch` : "Incubation slots in use"}
            </p>
            <button type="button" class="home-link" data-nav="incubation">
              Open incubation
            </button>
          </article>

          ${
            partner
              ? html`
                  <article class="home-tile home-tile--wide home-partner">
                    <img
                      class="home-partner-img"
                      src="${partnerSrc}"
                      alt="${partner.name ?? "Active Pokemon"}"
                      loading="lazy"
                      decoding="async"
                    />
                    <div class="home-partner-info">
                      <p class="home-tile-label">Active partner</p>
                      <p class="home-partner-name">
                        ${partner.name ?? "Pokemon"}
                      </p>
                      <p class="home-tile-hint">
                        ${partner.level ? `Level ${partner.level}` : "No level yet"}${partner.dex ? ` • #${partner.dex}` : ""}
                      </p>
                      <button
                        type="button"
                        class="home-link"
                        data-nav="mypokemon"
                      >
                        View My Pokemon
                      </button>
                    </div>
                  </article>
                `
              : ""
          }
        </div>

        <h2 class="section-title">Quick actions</h2>
        <div class="home-actions">
          ${raw(
            QUICK_ACTIONS.map(
              ([tab, label, hint, icon]) => html`
                <button type="button" class="home-action" data-nav="${tab}">
                  <span class="home-action-icon" aria-hidden="true"
                    ><svg><use href="#${icon}"></use></svg
                  ></span>
                  <span>
                    <strong>${label}</strong>
                    <span class="home-action-hint">${hint}</span>
                  </span>
                </button>
              `,
            ).join(""),
          )}
        </div>
      </section>
    `,
  );
}
