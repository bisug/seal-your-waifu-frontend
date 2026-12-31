import { useResource } from "../../shared/api/use-resource.ts";
import {
  SectionHeader,
  StatTile,
  ProgressBar,
} from "../../shared/ui/common.tsx";
import { ErrorState, LoadingGrid } from "../../entities/character/ui/cards.tsx";

export function AchievementsPage() {
  const { data, loading, error, refresh } =
    useResource<any[]>("/achievements/list");
  if (loading && !data)
    return (
      <section className="page-shell page-shell--narrow">
        <LoadingGrid count={4} />
      </section>
    );
  if (error && !data)
    return (
      <section className="page-shell page-shell--narrow">
        <p className="page-kicker">Badges</p>
        <h1 className="page-title">Milestones</h1>
        <ErrorState message={error} onRetry={() => void refresh(true)} />
      </section>
    );

  const items = [...(data ?? [])].sort(
    (a: any, b: any) => Number(b.unlocked) - Number(a.unlocked),
  );
  const unlocked = items.filter((item: any) => item.unlocked).length;
  const percent = items.length
    ? Math.round((unlocked / items.length) * 100)
    : 0;

  return (
    <section className="page-shell page-shell--narrow">
      <SectionHeader
        kicker="Badges"
        title="Milestones"
        description="Achievements and honors you have earned."
      />
      <div className="stat-grid">
        <StatTile label="Unlocked" value={`${unlocked} / ${items.length}`} />
        <StatTile label="Completion" value={`${percent}%`} />
      </div>
      <ProgressBar current={unlocked} total={items.length} />
      <h2 className="section-title">All milestones</h2>
      <div className="achievement-list">
        {items.map((item: any, i: number) => (
          <article
            className={`panel achievement ${item.unlocked ? "achievement--unlocked" : ""}`}
            key={item.id ?? i}
          >
            <div className="achievement-icon" aria-hidden="true">
              {item.unlocked ? "✓" : "·"}
            </div>
            <div>
              <h3>{item.name ?? "Achievement"}</h3>
              <p className="text-meta">{item.description ?? ""}</p>
            </div>
            <span className="text-meta">+{item.reward_xp ?? 0} XP</span>
          </article>
        ))}
      </div>
    </section>
  );
}
