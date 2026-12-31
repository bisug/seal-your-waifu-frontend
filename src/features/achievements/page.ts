// @ts-nocheck
import { html, raw, render } from "../../shared/lib/dom.ts";
import { createResource } from "../../shared/api/resource.ts";
import {
  sectionHeader,
  statTile,
  progressBar,
} from "../../shared/ui/common.ts";
import { errorState, loadingGrid } from "../../entities/character/ui/cards.ts";

export function mountAchievements(root) {
  const resource = createResource("/achievements/list");
  let disposed = false;

  function draw(state) {
    if (disposed) return;
    if (state.loading && !state.data) {
      render(
        root,
        html`<section class="page-shell page-shell--narrow">
          ${raw(loadingGrid(4))}
        </section>`,
      );
      return;
    }
    if (state.error && !state.data) {
      render(
        root,
        html`<section class="page-shell page-shell--narrow">
          <h1 class="page-title">Milestones</h1>
          ${raw(errorState(state.error))}
        </section>`,
      );
      return;
    }

    const items = [...(state.data ?? [])].sort(
      (a, b) => Number(b.unlocked) - Number(a.unlocked),
    );
    const unlocked = items.filter((item) => item.unlocked).length;
    const percent = items.length
      ? Math.round((unlocked / items.length) * 100)
      : 0;

    render(
      root,
      html`
        <section class="page-shell page-shell--narrow">
          ${raw(sectionHeader("Milestones", "Achievements and honors you have earned"))}
          <div class="stat-grid">
            ${raw(statTile("Unlocked", `${unlocked} / ${items.length}`))}
            ${raw(statTile("Completion", `${percent}%`))}
          </div>
          ${raw(progressBar(unlocked, items.length))}
          <h2 class="section-title">All milestones</h2>
          <div class="achievement-list">
            ${raw(
              items
                .map(
                  (item) => html`
                    <article
                      class="panel achievement ${item.unlocked ? "achievement--unlocked" : ""}"
                    >
                      <div class="achievement-icon" aria-hidden="true">
                        ${item.unlocked ? "✓" : "·"}
                      </div>
                      <div>
                        <h3>${item.name ?? "Achievement"}</h3>
                        <p class="text-meta">${item.description ?? ""}</p>
                      </div>
                      <span class="text-meta">+${item.reward_xp ?? 0} XP</span>
                    </article>
                  `,
                )
                .join(""),
            )}
          </div>
        </section>
      `,
    );
  }

  const off = resource.subscribe(draw);
  void resource.refresh().catch(() => {});
  draw(resource.getState());

  return {
    unmount() {
      disposed = true;
      off();
      resource.destroy();
    },
  };
}
