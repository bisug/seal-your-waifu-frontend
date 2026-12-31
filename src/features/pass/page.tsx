import { useState } from "react";
import {
  apiFetch,
  getErrorMessage,
  invalidateQueries,
} from "../../shared/api/client.ts";
import { refreshUser } from "../../shared/auth/session.ts";
import { useResource } from "../../shared/api/use-resource.ts";
import { tgOpenInvoice, tgSelection } from "../../shared/telegram/mini-app.ts";
import { showConfirm, showToast } from "../../shared/ui/feedback.ts";
import { ErrorState } from "../../entities/character/ui/cards.tsx";
import { ProgressBar, SectionHeader } from "../../shared/ui/common.tsx";
import { formatNumber } from "../../shared/lib/utils.ts";
import { Tabs, TabsList, TabsTrigger } from "../../shared/ui/tabs.tsx";

const TIERS = ["free", "premium", "elite"] as const;
const EGG_LABELS: Record<number, string> = {
  1: "Golden",
  2: "Void",
  3: "Rare",
  4: "Legendary",
  5: "Celestial",
};

export function rewardLabel(reward: any, tier: string) {
  const value = reward?.[tier] ?? reward?.free;
  if (!value) return "None";
  const base =
    value.type === "shards"
      ? `${formatNumber(value.amount ?? 0)} Coins`
      : `${EGG_LABELS[Number(value.tier)] ?? `Tier ${value.tier}`} Egg`;
  const extra = Number(reward?.[`${tier}_extra_amount`] ?? 0);
  return extra ? `${base} + ${formatNumber(extra)} Coins` : base;
}

function bankSummary(bank: any = {}) {
  const shards = Number(bank.shards ?? 0);
  const eggs = Object.entries(bank)
    .filter(([key]) => key.startsWith("eggs_t"))
    .reduce((sum, [, value]) => sum + Number(value ?? 0), 0);
  return { shards, eggs, hasValue: shards > 0 || eggs > 0 };
}

export function PassPage({ context: _context }: { context?: any }) {
  const { data, error, refresh } = useResource<any>("/pass_data");
  const [busy, setBusy] = useState<string | null>(null);
  const [tierView, setTierView] = useState<string | null>(null);

  async function refreshAll() {
    invalidateQueries(["/pass_data", "/me"]);
    await Promise.allSettled([refresh(true), refreshUser()]);
  }

  async function claimLevel(value: number) {
    setBusy(`level-${value}`);
    try {
      const result: any = await apiFetch(`/claim_level/${value}`, {
        method: "POST",
      });
      showToast(
        result?.status === "already_claimed"
          ? "Reward already claimed"
          : `Level ${value} claimed`,
        "success",
      );
      await refreshAll();
    } catch (cause) {
      showToast(getErrorMessage(cause), "error");
    } finally {
      setBusy(null);
    }
  }

  async function claimAll() {
    const d = data ?? {};
    const level = Math.min(Number(d.level ?? 0), Number(d.max_level ?? 100));
    const claimed = d.claimed_levels ?? [];
    const milestones = d.milestones ?? [
      5, 10, 20, 25, 30, 40, 50, 60, 75, 80, 90, 100,
    ];
    const claimable = milestones.filter(
      (value: number) => level >= value && !claimed.includes(value),
    );
    if (!claimable.length) return;
    setBusy("claim-all");
    let count = 0;
    for (const value of claimable) {
      try {
        const result: any = await apiFetch(`/claim_level/${value}`, {
          method: "POST",
        });
        if (result?.status === "success") count += 1;
      } catch {
        /* ignore */
      }
    }
    if (count) showToast(`Claimed ${count} pass levels.`, "success");
    await refreshAll();
    setBusy(null);
  }

  async function buyLevel() {
    const cost = Number(data?.level_buy_cost ?? 0);
    const ok = await showConfirm(
      `Buy 1 level for ${formatNumber(cost)} Coins?`,
      { title: "Buy level", confirmLabel: "Buy" },
    );
    if (!ok) return;
    setBusy("buy");
    try {
      await apiFetch("/buy_level?levels=1", { method: "POST" });
      showToast("Level purchased.", "success");
      await refreshAll();
    } catch (cause) {
      showToast(getErrorMessage(cause), "error");
    } finally {
      setBusy(null);
    }
  }

  async function claimBank() {
    setBusy("bank");
    try {
      const result: any = await apiFetch("/claim_bank", { method: "POST" });
      showToast(result?.message ?? "Vault claimed.", "success");
      await refreshAll();
    } catch (cause) {
      showToast(getErrorMessage(cause), "error");
    } finally {
      setBusy(null);
    }
  }

  async function upgrade(tier: string) {
    setBusy(tier);
    try {
      const invoice: any = await apiFetch(`/shop/pass_invoice/${tier}`, {
        method: "POST",
      });
      if (!invoice?.invoice_url) {
        showToast("Open this inside Telegram to upgrade.", "error");
        return;
      }
      tgOpenInvoice(invoice.invoice_url, (status: string) => {
        showToast(
          status === "paid"
            ? `${tier} payment received`
            : "Payment not completed.",
          status === "paid" ? "success" : "info",
        );
        if (status === "paid") void refreshAll();
      });
    } catch (cause) {
      showToast(getErrorMessage(cause), "error");
    } finally {
      setBusy(null);
    }
  }

  if (error && !data) {
    return (
      <section className="page-shell page-shell--narrow">
        <p className="page-kicker">Season track</p>
        <h1 className="page-title">Season Pass</h1>
        <ErrorState message={error} onRetry={() => void refresh(true)} />
      </section>
    );
  }
  if (!data) {
    return (
      <section className="page-shell page-shell--narrow">
        <SectionHeader
          title="Season Pass"
          description="Loading season pass..."
        />
        <p className="empty-message">Loading...</p>
      </section>
    );
  }

  const level = Math.min(
    Number(data.level ?? 0),
    Number(data.max_level ?? 100),
  );
  const maxLevel = Number(data.max_level ?? 100);
  const claimed = Array.isArray(data.claimed_levels) ? data.claimed_levels : [];
  const milestones = Array.isArray(data.milestones)
    ? data.milestones
    : [5, 10, 20, 25, 30, 40, 50, 60, 75, 80, 90, 100];
  const claimable = milestones.filter(
    (value: number) => level >= value && !claimed.includes(value),
  );
  const current = data.pass_type ?? "free";
  const next =
    current === "free" ? "premium" : current === "premium" ? "elite" : null;
  const bank = bankSummary(data.pass_bank);
  const viewTier = tierView ?? current;

  return (
    <section className="page-shell page-shell--narrow">
      <header className="page-header">
        <div>
          <h1 className="page-title">{data.season_name ?? "Season Pass"}</h1>
          <p className="page-description">Level up to unlock rewards</p>
        </div>
        <div className="level-badge">
          <span className="text-meta">Level</span>
          <strong className="font-mono">{level}</strong>
        </div>
      </header>
      <ProgressBar current={level} total={maxLevel} label="Season progress" />

      <section className="panel pass-actions">
        <div>
          <strong>Buy level</strong>
          <span className="text-meta">
            {formatNumber(data.level_buy_cost ?? 0)} Coins / level
          </span>
        </div>
        <button
          type="button"
          className="button button--small"
          data-action="buy-level"
          disabled={level >= maxLevel || Boolean(busy)}
          onClick={() => void buyLevel()}
        >
          +1 Level
        </button>
      </section>

      <div className="tier-grid">
        {TIERS.map((tier) => (
          <div
            className={`tier-card ${current === tier ? "tier-card--active" : ""}`}
            key={tier}
          >
            <strong>{tier}</strong>
            <span className="text-meta">
              {TIERS.indexOf(current as any) < TIERS.indexOf(tier)
                ? `${data.prices?.[tier] ?? 0} â˜…`
                : "Unlocked"}
            </span>
          </div>
        ))}
      </div>

      {next ? (
        <section className="panel upgrade-panel">
          <div>
            <h2 className="section-title">
              {next[0].toUpperCase() + next.slice(1)} upgrade
            </h2>
            <p className="text-meta">
              {data.tiers?.[next]?.summary ??
                "Better hunt yields, more egg drops, faster incubation."}
            </p>
          </div>
          <div className="upgrade-buy">
            <strong className="font-mono">
              {formatNumber(data.upgrade_prices?.[next] ?? 0)}
            </strong>
            <span className="text-meta">Stars</span>
            <button
              type="button"
              className="button button--small"
              data-upgrade={next}
              disabled={Boolean(busy)}
              onClick={() => void upgrade(next)}
            >
              Upgrade
            </button>
          </div>
        </section>
      ) : null}

      {bank.hasValue ? (
        <section className="panel pass-actions">
          <div>
            <strong>Vault</strong>
            <span className="text-meta">
              {formatNumber(bank.shards)} Coins / {bank.eggs} eggs
            </span>
          </div>
          <button
            type="button"
            className="button button--small"
            data-action="claim-bank"
            disabled={Boolean(busy)}
            onClick={() => void claimBank()}
          >
            Claim
          </button>
        </section>
      ) : null}

      <div className="group-head">
        <h2 className="section-title">Milestone rewards</h2>
        {claimable.length ? (
          <button
            type="button"
            className="button button--small"
            data-action="claim-all"
            disabled={Boolean(busy)}
            onClick={() => void claimAll()}
          >
            Claim all ({claimable.length})
          </button>
        ) : null}
      </div>

      <Tabs value={viewTier} onValueChange={setTierView}>
        <TabsList aria-label="Reward tier preview">
          {TIERS.map((tier) => (
            <TabsTrigger key={tier} value={tier}>
              {tier[0].toUpperCase() + tier.slice(1)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="milestone-list">
        {milestones.map((value: number) => {
          const done = claimed.includes(value);
          const canClaim = level >= value && !done;
          const reward = data.tracks?.[value]
            ? rewardLabel(data.tracks[value], viewTier)
            : "Level reward";
          return (
            <div
              className={`milestone ${done ? "milestone--done" : ""} ${canClaim ? "milestone--ready" : ""}`}
              key={value}
            >
              <strong className="font-mono">{value}</strong>
              <span className="text-meta">{reward}</span>
              {done ? (
                <span role="img" aria-label="Claimed">
                  âœ“
                </span>
              ) : (
                <button
                  type="button"
                  className="button button--small"
                  data-claim={value}
                  disabled={!(canClaim && !busy)}
                  onClick={() => {
                    tgSelection();
                    void claimLevel(Number(value));
                  }}
                >
                  {canClaim ? "Claim" : "Locked"}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
