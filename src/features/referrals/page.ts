// @ts-nocheck
import { html, raw, render } from "../../shared/lib/dom.ts";
import { createResource } from "../../shared/api/resource.ts";
import {
  tgOpenTelegramLink,
  tgSelection,
} from "../../shared/telegram/mini-app.ts";
import { showToast } from "../../shared/ui/feedback.ts";
import { errorState } from "../../entities/character/ui/cards.ts";
import { sectionHeader, statTile } from "../../shared/ui/common.ts";
import { formatNumber } from "../../shared/lib/utils.ts";

export function mountReferrals(root, { user }) {
  const list = createResource("/social/referrals", { initial: [] });
  const stats = createResource("/social/referrals/stats");
  let disposed = false;

  const bot = (
    globalThis.window?.SEAL_CONFIG?.BOT_USERNAME || "SealYourWaifuBot"
  ).replace(/^@/, "");
  const link = user?.id ? `https://t.me/${bot}?start=ref_${user.id}` : "";

  function draw() {
    if (disposed) return;
    const listState = list.getState();
    const statState = stats.getState();
    if (listState.error && !listState.data?.length) {
      render(
        root,
        html`<section class="page-shell page-shell--narrow">
          <h1 class="page-title">Recruitment</h1>
          ${raw(errorState(listState.error))}
        </section>`,
      );
      return;
    }

    const referrals = listState.data ?? [];
    const data = statState.data ?? {};
    const count = data.invited_count ?? referrals.length ?? 0;
    const earned = data.earned_shards ?? count * 500;

    render(
      root,
      html`
        <section class="page-shell page-shell--narrow">
          ${raw(sectionHeader("Recruitment", "Invite friends and earn Coins"))}
          <div class="panel referral-link">
            <span class="stat-label">Your referral link</span>
            <code class="referral-code"
              >${link || "Generating referral link…"}</code
            >
            <div class="button-row">
              <button
                type="button"
                class="button"
                data-action="share"
                ${link ? "" : "disabled"}
              >
                Share link
              </button>
              <button
                type="button"
                class="button button--ghost"
                data-action="copy"
                ${link ? "" : "disabled"}
              >
                Copy link
              </button>
            </div>
          </div>
          <div class="stat-grid">
            ${raw(statTile("Friends joined", formatNumber(count)))}
            ${raw(statTile("Earned", formatNumber(earned)))}
            ${raw(statTile("Inviter reward", `${formatNumber(data.referrer_reward_shards ?? 500)} + ${data.referrer_reward_xp ?? 50} XP`))}
            ${raw(statTile("Friend reward", formatNumber(data.referred_reward_shards ?? 2500)))}
          </div>
          <h2 class="section-title">Referred friends</h2>
          ${
            referrals.length
              ? html`<ul class="simple-list">
                  ${raw(referrals.map((ref) => html`<li><span>${ref.referred_name ?? `User ${ref.referred_id}`}</span><span class="text-meta ${ref.rewarded ? "text-success" : ""}">${ref.rewarded ? "Rewarded" : "Pending"}</span></li>`).join(""))}
                </ul>`
              : html`<p class="empty-message">No friends joined yet.</p>`
          }
        </section>
      `,
    );
  }

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      tgSelection();
      showToast("Referral link copied.", "success");
    } catch {
      showToast("Manual copy required.", "error");
    }
  }

  function share() {
    if (!link) return;
    const url = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent("Join me on SEAL. Hatch and collect anime waifus. Starter perks for new collectors.")}`;
    tgSelection();
    tgOpenTelegramLink(url);
  }

  const onClick = (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "copy") void copy();
    else if (action === "share") share();
  };

  root.addEventListener("click", onClick);
  const offList = list.subscribe(draw);
  const offStats = stats.subscribe(draw);
  void list.refresh().catch(() => {});
  void stats.refresh().catch(() => {});
  draw();

  return {
    unmount() {
      disposed = true;
      offList();
      offStats();
      list.destroy();
      stats.destroy();
      root.removeEventListener("click", onClick);
    },
  };
}
