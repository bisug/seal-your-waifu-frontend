// @ts-nocheck
import {
  apiFetch,
  getErrorMessage,
  invalidateQueries,
} from "../../shared/api/client.ts";
import { refreshUser } from "../../shared/auth/session.ts";
import { html, raw, render } from "../../shared/lib/dom.ts";
import { createResource } from "../../shared/api/resource.ts";
import { tgSelection } from "../../shared/telegram/mini-app.ts";
import { showToast } from "../../shared/ui/feedback.ts";
import {
  emptyState,
  errorState,
  loadingGrid,
} from "../../entities/character/ui/cards.ts";
import { progressBar } from "../../shared/ui/common.ts";
import { formatNumber } from "../../shared/lib/utils.ts";

const GROUPS = [
  ["daily", "Daily tasks"],
  ["weekly", "Weekly missions"],
  ["pass", "Season pass objectives"],
];

export function mountQuests(root) {
  const resource = createResource("/quests");
  let claiming = null;
  let claimingAll = false;
  let disposed = false;

  function claimable(data) {
    const all = [
      ...(data?.daily ?? []),
      ...(data?.weekly ?? []),
      ...(data?.pass ?? []),
    ];
    return all.filter(
      (q) =>
        Number(q.progress ?? 0) >= Number(q.target ?? 1) &&
        !q.claimed &&
        !q.locked,
    );
  }

  function questCard(quest) {
    const complete = Number(quest.progress ?? 0) >= Number(quest.target ?? 1);
    return html`
      <article
        class="panel quest ${quest.claimed ? "quest--claimed" : ""} ${quest.locked ? "quest--locked" : ""}"
      >
        <div class="quest-head">
          <div>
            <h3 class="quest-name">${quest.name ?? "Mission"}</h3>
            <p class="quest-description">${quest.description ?? ""}</p>
          </div>
          <div class="quest-reward">
            <strong class="font-mono"
              >${formatNumber(quest.reward_shards ?? 0)}</strong
            >
            <span class="text-meta">Coins</span>
            <span class="text-meta">+${quest.reward_xp ?? 0} XP</span>
          </div>
        </div>
        <div class="quest-foot">
          ${raw(progressBar(quest.progress ?? 0, quest.target ?? 1, { label: "Progress" }))}
          ${
            quest.claimed
              ? html`<span class="quest-done" role="img" aria-label="Claimed"
                  >✓</span
                >`
              : html`<button
                  type="button"
                  class="button quest-claim"
                  data-claim="${quest.id ?? ""}"
                  ${!complete || quest.locked || claiming ? "disabled" : ""}
                >
                  ${complete ? "Claim" : "Locked"}
                </button>`
          }
        </div>
      </article>
    `;
  }

  function draw(state) {
    if (disposed) return;
    const data = state.data;
    const available = claimable(data);
    if (state.loading && !data) {
      render(
        root,
        html`<section class="page-shell page-shell--narrow">
          ${raw(loadingGrid(4))}
        </section>`,
      );
      return;
    }
    if (state.error && !data) {
      render(
        root,
        html`<section class="page-shell page-shell--narrow">
          <h1 class="page-title">Tasks</h1>
          ${raw(errorState(state.error))}
        </section>`,
      );
      return;
    }

    const groups = GROUPS.map(([key, title]) => {
      const quests = data?.[key] ?? [];
      return html`
        <section class="quest-group">
          <div class="group-head">
            <h2>${title}</h2>
            <span class="text-meta"
              >${quests.filter((q) => q.claimed).length} /
              ${quests.length}</span
            >
          </div>
          ${quests.length ? raw(quests.map(questCard).join("")) : raw(emptyState("No missions available", ""))}
        </section>
      `;
    });

    render(
      root,
      html`
        <section class="page-shell page-shell--narrow">
          <header class="page-header">
            <div>
              <h1 class="page-title">Tasks</h1>
              <p class="page-description">
                Daily missions and milestone rewards
              </p>
            </div>
            ${available.length ? html`<button type="button" class="button" data-action="claim-all" ${claimingAll ? "disabled" : ""}>Claim all (${available.length})</button>` : ""}
          </header>
          ${raw(groups.join(""))}
        </section>
      `,
    );
  }

  async function claim(id) {
    claiming = id;
    tgSelection();
    try {
      const result = await apiFetch(`/quests/claim/${id}`, { method: "POST" });
      showToast(
        `Mission complete: +${formatNumber(result?.reward_shards ?? 0)} Coins`,
        "success",
      );
      invalidateQueries(["/quests", "/me"]);
      await Promise.allSettled([resource.refresh(true), refreshUser()]);
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      claiming = null;
      draw(resource.getState());
    }
  }

  async function claimAll() {
    const quests = claimable(resource.getState().data);
    if (!quests.length || claimingAll) return;
    claimingAll = true;
    let total = 0;
    let count = 0;
    for (const quest of quests) {
      try {
        const result = await apiFetch(`/quests/claim/${quest.id}`, {
          method: "POST",
        });
        total += Number(result?.reward_shards ?? quest.reward_shards ?? 0);
        count += 1;
      } catch {
        /* ignore */
      }
    }
    claimingAll = false;
    if (count) {
      showToast(
        `Claimed ${count} missions: +${formatNumber(total)} Coins`,
        "success",
      );
      invalidateQueries(["/quests", "/me"]);
      await Promise.allSettled([resource.refresh(true), refreshUser()]);
    } else {
      showToast("No missions could be claimed.", "error");
    }
    draw(resource.getState());
  }

  const onClick = (event) => {
    if (event.target.closest('[data-action="claim-all"]')) {
      void claimAll();
      return;
    }
    const button = event.target.closest("[data-claim]");
    if (button) void claim(button.dataset.claim);
  };

  root.addEventListener("click", onClick);
  const off = resource.subscribe(draw);
  void resource.refresh().catch(() => {});
  draw(resource.getState());

  return {
    unmount() {
      disposed = true;
      off();
      resource.destroy();
      root.removeEventListener("click", onClick);
    },
  };
}
