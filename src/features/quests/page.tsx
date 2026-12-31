import { useState } from "react";
import {
  apiFetch,
  getErrorMessage,
  invalidateQueries,
} from "../../shared/api/client.ts";
import { refreshUser } from "../../shared/auth/session.ts";
import { useResource } from "../../shared/api/use-resource.ts";
import { tgSelection } from "../../shared/telegram/mini-app.ts";
import { showToast } from "../../shared/ui/feedback.ts";
import {
  EmptyState,
  ErrorState,
  LoadingGrid,
} from "../../entities/character/ui/cards.tsx";
import { ProgressBar } from "../../shared/ui/common.tsx";
import { formatNumber } from "../../shared/lib/utils.ts";

const GROUPS = [
  ["daily", "Daily tasks"],
  ["weekly", "Weekly missions"],
  ["pass", "Season pass objectives"],
] as const;

export function QuestsPage() {
  const { data, loading, error, refresh } = useResource<any>("/quests");
  const [claiming, setClaiming] = useState<string | null>(null);
  const [claimingAll, setClaimingAll] = useState(false);

  const allQuests = [
    ...(data?.daily ?? []),
    ...(data?.weekly ?? []),
    ...(data?.pass ?? []),
  ];
  const available = allQuests.filter(
    (q: any) =>
      Number(q.progress ?? 0) >= Number(q.target ?? 1) &&
      !q.claimed &&
      !q.locked,
  );

  async function claim(id: string) {
    setClaiming(id);
    tgSelection();
    try {
      const result: any = await apiFetch(`/quests/claim/${id}`, {
        method: "POST",
      });
      showToast(
        `Mission complete: +${formatNumber(result?.reward_shards ?? 0)} Coins`,
        "success",
      );
      invalidateQueries(["/quests", "/me"]);
      await Promise.allSettled([refresh(true), refreshUser()]);
    } catch (cause) {
      showToast(getErrorMessage(cause), "error");
    } finally {
      setClaiming(null);
    }
  }

  async function claimAll() {
    if (!available.length || claimingAll) return;
    setClaimingAll(true);
    let total = 0;
    let count = 0;
    for (const quest of available) {
      try {
        const result: any = await apiFetch(`/quests/claim/${quest.id}`, {
          method: "POST",
        });
        total += Number(result?.reward_shards ?? quest.reward_shards ?? 0);
        count += 1;
      } catch {
        /* ignore */
      }
    }
    setClaimingAll(false);
    if (count) {
      showToast(
        `Claimed ${count} missions: +${formatNumber(total)} Coins`,
        "success",
      );
      invalidateQueries(["/quests", "/me"]);
      await Promise.allSettled([refresh(true), refreshUser()]);
    } else {
      showToast("No missions could be claimed.", "error");
    }
  }

  if (loading && !data)
    return (
      <section className="page-shell page-shell--narrow">
        <LoadingGrid count={4} />
      </section>
    );
  if (error && !data)
    return (
      <section className="page-shell page-shell--narrow">
        <p className="page-kicker">Missions</p>
        <h1 className="page-title">Tasks</h1>
        <ErrorState message={error} onRetry={() => void refresh(true)} />
      </section>
    );

  return (
    <section className="page-shell page-shell--narrow">
      <header className="page-header">
        <div>
          <p className="page-kicker">Missions</p>
          <h1 className="page-title">Tasks</h1>
          <p className="page-description">
            Daily missions and milestone rewards
          </p>
        </div>
        {available.length ? (
          <button
            type="button"
            className="button"
            onClick={() => void claimAll()}
            disabled={claimingAll}
          >
            Claim all ({available.length})
          </button>
        ) : null}
      </header>
      {GROUPS.map(([key, title]) => {
        const quests = (data?.[key] ?? []) as any[];
        return (
          <section className="quest-group" key={key}>
            <div className="group-head">
              <h2>{title}</h2>
              <span className="text-meta">
                {quests.filter((q) => q.claimed).length} / {quests.length}
              </span>
            </div>
            {quests.length ? (
              quests.map((quest: any) => {
                const complete =
                  Number(quest.progress ?? 0) >= Number(quest.target ?? 1);
                return (
                  <article
                    className={`panel quest ${quest.claimed ? "quest--claimed" : ""} ${quest.locked ? "quest--locked" : ""}`}
                    key={quest.id ?? quest.name}
                  >
                    <div className="quest-head">
                      <div>
                        <h3 className="quest-name">
                          {quest.name ?? "Mission"}
                        </h3>
                        <p className="quest-description">
                          {quest.description ?? ""}
                        </p>
                      </div>
                      <div className="quest-reward">
                        <strong className="font-mono">
                          {formatNumber(quest.reward_shards ?? 0)}
                        </strong>
                        <span className="text-meta">Coins</span>
                        <span className="text-meta">
                          +{quest.reward_xp ?? 0} XP
                        </span>
                      </div>
                    </div>
                    <div className="quest-foot">
                      <ProgressBar
                        current={quest.progress ?? 0}
                        total={quest.target ?? 1}
                        label="Progress"
                      />
                      {quest.claimed ? (
                        <span
                          className="quest-done"
                          role="img"
                          aria-label="Claimed"
                        >
                          ✓
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="button quest-claim"
                          disabled={
                            !complete ||
                            quest.locked ||
                            claiming === quest.id ||
                            claimingAll
                          }
                          onClick={() => void claim(quest.id)}
                        >
                          {claiming === quest.id
                            ? "Claiming..."
                            : quest.locked
                              ? "Locked"
                              : complete
                                ? "Claim"
                                : `${formatNumber(quest.progress ?? 0)}/${formatNumber(quest.target ?? 1)}`}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })
            ) : (
              <EmptyState
                title="No missions available"
                message="Check back later for new missions."
              />
            )}
          </section>
        );
      })}
    </section>
  );
}
