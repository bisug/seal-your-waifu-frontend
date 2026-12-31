import { useResource } from "../../shared/api/use-resource.ts";
import {
  tgOpenTelegramLink,
  tgSelection,
} from "../../shared/telegram/mini-app.ts";
import { showToast } from "../../shared/ui/feedback.ts";
import { ErrorState } from "../../entities/character/ui/cards.tsx";
import { SectionHeader, StatTile } from "../../shared/ui/common.tsx";
import { formatNumber } from "../../shared/lib/utils.ts";

export function ReferralsPage({ context }: { context: any }) {
  const user = context?.user;
  const list = useResource<any[]>("/social/referrals", { initial: [] });
  const stats = useResource<any>("/social/referrals/stats");
  const bot = "SealYourWaifuBot";
  const link = user?.id ? `https://t.me/${bot}?start=ref_${user.id}` : "";

  const referrals = list.data ?? [];
  const data = stats.data ?? {};
  const count = data.invited_count ?? referrals.length ?? 0;
  const earned = data.earned_shards ?? count * 500;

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

  if (list.error && !list.data?.length)
    return (
      <section className="page-shell page-shell--narrow">
        <p className="page-kicker">Invite circle</p>
        <h1 className="page-title">Recruitment</h1>
        <ErrorState
          message={list.error}
          onRetry={() => void list.refresh(true)}
        />
      </section>
    );

  return (
    <section className="page-shell page-shell--narrow">
      <SectionHeader
        kicker="Invite circle"
        title="Recruitment"
        description="Invite friends and earn Coins."
      />
      <div className="panel referral-link">
        <span className="stat-label">Your referral link</span>
        <code className="referral-code">
          {link || "Generating referral link..."}
        </code>
        <div className="button-row">
          <button
            type="button"
            className="button"
            onClick={share}
            disabled={!link}
          >
            Share link
          </button>
          <button
            type="button"
            className="button button--ghost"
            onClick={() => void copy()}
            disabled={!link}
          >
            Copy link
          </button>
        </div>
      </div>
      <div className="stat-grid">
        <StatTile label="Friends joined" value={formatNumber(count)} />
        <StatTile label="Earned" value={formatNumber(earned)} />
        <StatTile
          label="Inviter reward"
          value={`${formatNumber(data.referrer_reward_shards ?? 500)} + ${data.referrer_reward_xp ?? 50} XP`}
        />
        <StatTile
          label="Friend reward"
          value={formatNumber(data.referred_reward_shards ?? 2500)}
        />
      </div>
      <h2 className="section-title">Referred friends</h2>
      {list.loading && !list.data ? (
        <p className="empty-message">Loading referrals...</p>
      ) : referrals.length ? (
        <ul className="simple-list">
          {referrals.map((ref: any) => (
            <li key={String(ref.referred_id ?? ref.referred_name)}>
              <span>{ref.referred_name ?? `User ${ref.referred_id}`}</span>
              <span
                className={`text-meta ${ref.rewarded ? "text-success" : ""}`}
              >
                {ref.rewarded ? "Rewarded" : "Pending"}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty-message">No friends joined yet.</p>
      )}
    </section>
  );
}
