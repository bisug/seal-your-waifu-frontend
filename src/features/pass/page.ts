// @ts-nocheck
import {
  apiFetch,
  getErrorMessage,
  invalidateQueries,
} from "../../shared/api/client.ts";
import { refreshUser } from "../../shared/auth/session.ts";
import { html, raw, render } from "../../shared/lib/dom.ts";
import { createResource } from "../../shared/api/resource.ts";
import { tgOpenInvoice, tgSelection } from "../../shared/telegram/mini-app.ts";
import { showConfirm, showToast } from "../../shared/ui/feedback.ts";
import { errorState } from "../../entities/character/ui/cards.ts";
import { progressBar, sectionHeader } from "../../shared/ui/common.ts";
import { formatNumber } from "../../shared/lib/utils.ts";

const TIERS = ["free", "premium", "elite"];
const EGG_LABELS = {
  1: "Golden",
  2: "Void",
  3: "Rare",
  4: "Legendary",
  5: "Celestial",
};

export function rewardLabel(reward, tier) {
  const value = reward?.[tier] ?? reward?.free;
  if (!value) return "None";
  const base =
    value.type === "shards"
      ? `${formatNumber(value.amount ?? 0)} Coins`
      : `${EGG_LABELS[Number(value.tier)] ?? `Tier ${value.tier}`} Egg`;
  const extra = Number(reward?.[`${tier}_extra_amount`] ?? 0);
  return extra ? `${base} + ${formatNumber(extra)} Coins` : base;
}

function bankSummary(bank = {}) {
  const shards = Number(bank.shards ?? 0);
  const eggs = Object.entries(bank)
    .filter(([key]) => key.startsWith("eggs_t"))
    .reduce((sum, [, value]) => sum + Number(value ?? 0), 0);
  return { shards, eggs, hasValue: shards > 0 || eggs > 0 };
}

export function mountPass(root) {
  const resource = createResource("/pass_data");
  let busy = null;
  let disposed = false;

  function draw() {
    if (disposed) return;
    const state = resource.getState();
    if (state.error && !state.data) {
      render(
        root,
        html`<section class="page-shell page-shell--narrow">
          <h1 class="page-title">Season Pass</h1>
          ${raw(errorState(state.error))}
        </section>`,
      );
      return;
    }
    const data = state.data;
    if (!data) {
      render(
        root,
        html`<section class="page-shell page-shell--narrow">
          ${raw(sectionHeader("Season Pass", "Loading…"))}
        </section>`,
      );
      return;
    }

    const level = Math.min(
      Number(data.level ?? 0),
      Number(data.max_level ?? 100),
    );
    const maxLevel = Number(data.max_level ?? 100);
    const claimed = Array.isArray(data.claimed_levels)
      ? data.claimed_levels
      : [];
    const milestones = Array.isArray(data.milestones)
      ? data.milestones
      : [5, 10, 20, 25, 30, 40, 50, 60, 75, 80, 90, 100];
    const claimable = milestones.filter(
      (value) => level >= value && !claimed.includes(value),
    );
    const current = data.pass_type ?? "free";
    const next =
      current === "free" ? "premium" : current === "premium" ? "elite" : null;
    const bank = bankSummary(data.pass_bank);

    render(
      root,
      html`
        <section class="page-shell page-shell--narrow">
          <header class="page-header">
            <div>
              <h1 class="page-title">${data.season_name ?? "Season Pass"}</h1>
              <p class="page-description">Level up to unlock rewards</p>
            </div>
            <div class="level-badge">
              <span class="text-meta">Level</span
              ><strong class="font-mono">${level}</strong>
            </div>
          </header>
          ${raw(progressBar(level, maxLevel, { label: "Season progress" }))}

          <section class="panel pass-actions">
            <div>
              <strong>Buy level</strong>
              <span class="text-meta"
                >${formatNumber(data.level_buy_cost ?? 0)} Coins / level</span
              >
            </div>
            <button
              type="button"
              class="button button--small"
              data-action="buy-level"
              ${level >= maxLevel || busy ? "disabled" : ""}
            >
              +1 Level
            </button>
          </section>

          <div class="tier-grid">
            ${raw(
              TIERS.map(
                (tier) => html`
                  <div
                    class="tier-card ${current === tier ? "tier-card--active" : ""}"
                  >
                    <strong>${tier}</strong>
                    <span class="text-meta"
                      >${TIERS.indexOf(current) < TIERS.indexOf(tier) ? `${data.prices?.[tier] ?? 0} ★` : "Unlocked"}</span
                    >
                  </div>
                `,
              ).join(""),
            )}
          </div>

          ${
            next
              ? html`
                  <section class="panel upgrade-panel">
                    <div>
                      <h2 class="section-title">
                        ${next[0].toUpperCase() + next.slice(1)} upgrade
                      </h2>
                      <p class="text-meta">
                        ${data.tiers?.[next]?.summary ?? "Better hunt yields, more egg drops, faster incubation."}
                      </p>
                    </div>
                    <div class="upgrade-buy">
                      <strong class="font-mono"
                        >${formatNumber(data.upgrade_prices?.[next] ?? 0)}</strong
                      >
                      <span class="text-meta">Stars</span>
                      <button
                        type="button"
                        class="button button--small"
                        data-upgrade="${next}"
                        ${busy ? "disabled" : ""}
                      >
                        Upgrade
                      </button>
                    </div>
                  </section>
                `
              : ""
          }
          ${
            bank.hasValue
              ? html`
                  <section class="panel pass-actions">
                    <div>
                      <strong>Vault</strong
                      ><span class="text-meta"
                        >${formatNumber(bank.shards)} Coins · ${bank.eggs}
                        eggs</span
                      >
                    </div>
                    <button
                      type="button"
                      class="button button--small"
                      data-action="claim-bank"
                      ${busy ? "disabled" : ""}
                    >
                      Claim
                    </button>
                  </section>
                `
              : ""
          }

          <div class="group-head">
            <h2 class="section-title">Milestone rewards</h2>
            ${claimable.length ? html`<button type="button" class="button button--small" data-action="claim-all" ${busy ? "disabled" : ""}>Claim all (${claimable.length})</button>` : ""}
          </div>
          <div class="milestone-list">
            ${raw(
              milestones
                .map((value) => {
                  const done = claimed.includes(value);
                  const canClaim = level >= value && !done;
                  const reward = data.tracks?.[value]
                    ? rewardLabel(data.tracks[value], current)
                    : "Level reward";
                  return html`
                    <div
                      class="milestone ${done ? "milestone--done" : ""} ${canClaim ? "milestone--ready" : ""}"
                    >
                      <strong class="font-mono">${value}</strong>
                      <span class="text-meta">${reward}</span>
                      ${
                        done
                          ? html`<span role="img" aria-label="Claimed">✓</span>`
                          : html`<button
                              type="button"
                              class="button button--small"
                              data-claim="${value}"
                              ${canClaim && !busy ? "" : "disabled"}
                            >
                              ${canClaim ? "Claim" : "Locked"}
                            </button>`
                      }
                    </div>
                  `;
                })
                .join(""),
            )}
          </div>
        </section>
      `,
    );
  }

  async function refresh() {
    invalidateQueries(["/pass_data", "/me"]);
    await Promise.allSettled([resource.refresh(true), refreshUser()]);
    draw();
  }

  async function claimLevel(value) {
    busy = `level-${value}`;
    draw();
    try {
      const result = await apiFetch(`/claim_level/${value}`, {
        method: "POST",
      });
      showToast(
        result?.status === "already_claimed"
          ? "Reward already claimed"
          : `Level ${value} claimed`,
        "success",
      );
      await refresh();
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      busy = null;
      draw();
    }
  }

  async function claimAll() {
    const data = resource.getState().data ?? {};
    const level = Math.min(
      Number(data.level ?? 0),
      Number(data.max_level ?? 100),
    );
    const claimed = data.claimed_levels ?? [];
    const milestones = data.milestones ?? [
      5, 10, 20, 25, 30, 40, 50, 60, 75, 80, 90, 100,
    ];
    const claimable = milestones.filter(
      (value) => level >= value && !claimed.includes(value),
    );
    if (!claimable.length) return;
    busy = "claim-all";
    let count = 0;
    for (const value of claimable) {
      try {
        const result = await apiFetch(`/claim_level/${value}`, {
          method: "POST",
        });
        if (result?.status === "success") count += 1;
      } catch {
        /* ignore */
      }
    }
    if (count) showToast(`Claimed ${count} pass levels.`, "success");
    await refresh();
    busy = null;
    draw();
  }

  async function buyLevel() {
    const cost = Number(resource.getState().data?.level_buy_cost ?? 0);
    const ok = await showConfirm(
      `Buy 1 level for ${formatNumber(cost)} Coins?`,
      {
        title: "Buy level",
        confirmLabel: "Buy",
      },
    );
    if (!ok) return;
    busy = "buy";
    draw();
    try {
      await apiFetch("/buy_level?levels=1", { method: "POST" });
      showToast("Level purchased.", "success");
      await refresh();
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      busy = null;
      draw();
    }
  }

  async function claimBank() {
    busy = "bank";
    draw();
    try {
      const result = await apiFetch("/claim_bank", { method: "POST" });
      showToast(result?.message ?? "Vault claimed.", "success");
      await refresh();
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      busy = null;
      draw();
    }
  }

  async function upgrade(tier) {
    busy = tier;
    draw();
    try {
      const invoice = await apiFetch(`/shop/pass_invoice/${tier}`, {
        method: "POST",
      });
      if (!invoice?.invoice_url) {
        showToast("Open this inside Telegram to upgrade.", "error");
        return;
      }
      tgOpenInvoice(invoice.invoice_url, (status) => {
        showToast(
          status === "paid"
            ? `${tier} payment received`
            : "Payment not completed.",
          status === "paid" ? "success" : "info",
        );
        if (status === "paid") void refresh();
      });
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      busy = null;
      draw();
    }
  }

  const onClick = (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "buy-level") {
      void buyLevel();
      return;
    }
    if (action === "claim-bank") {
      void claimBank();
      return;
    }
    if (action === "claim-all") {
      void claimAll();
      return;
    }
    const claim = event.target.closest("[data-claim]");
    if (claim) {
      tgSelection();
      void claimLevel(Number(claim.dataset.claim));
      return;
    }
    const tier = event.target.closest("[data-upgrade]");
    if (tier) void upgrade(tier.dataset.upgrade);
  };

  root.addEventListener("click", onClick);
  const off = resource.subscribe(draw);
  void resource.refresh().catch(() => {});
  draw();

  return {
    unmount() {
      disposed = true;
      off();
      resource.destroy();
      root.removeEventListener("click", onClick);
    },
  };
}
