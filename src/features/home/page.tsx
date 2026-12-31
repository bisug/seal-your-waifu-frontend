import { ProgressBar } from "../../shared/ui/common.tsx";
import { Button, Icon } from "../../shared/ui/primitives.tsx";
import {
  FALLBACK_IMAGE,
  cdnUrl,
  formatNumber,
  getPokemonSpriteFallback,
} from "../../shared/lib/utils.ts";

function isEggReady(egg: any, now: number) {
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
] as const;

const HERO_ACTIONS = [
  ["incubation", "Incubate", "i-egg"],
  ["gallery", "Gallery", "i-grid"],
  ["shop", "Market", "i-store"],
  ["quests", "Tasks", "i-list"],
] as const;

export function ProfilePage({
  user,
  onNavigate,
}: {
  user: any;
  onNavigate: (tab: string) => void;
}) {
  if (!user) return null;
  const stats = user.stats ?? {};
  const eggs = user.eggs ?? [];
  const now = Date.now();
  const readyEggs = eggs.filter((egg: any) => isEggReady(egg, now)).length;
  const activeIncubations = Number(
    stats.active_incubations ??
      eggs.filter((egg: any) => egg.status === "incubating").length,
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
    .join(" · ");

  return (
    <section className="page-shell home-shell">
      <header className="home-hero">
        <div className="home-hero-top">
          <div className="home-identity">
            <span className="home-avatar" aria-hidden="true">
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                />
              ) : (
                initial
              )}
            </span>
            <div className="home-identity-text">
              <p className="home-kicker">{title}</p>
              <h1 className="page-title home-name">Hello, {name}</h1>
              <p className="home-meta">{meta}</p>
            </div>
          </div>
          <div className="home-hero-rank">
            <span className="home-tile-label">Rank</span>
            <strong className="home-rank-value font-mono">{rank}</strong>
          </div>
        </div>

        <div className="home-balance">
          <p className="home-tile-label">Coins balance</p>
          <p className="home-balance-value font-mono">
            {formatNumber(user.balance ?? 0)}
          </p>
          <p className="home-tile-hint">Earned from hunts and tasks</p>
        </div>

        <div className="home-hero-progress">
          <ProgressBar
            current={xpCurrent}
            total={xpNeeded}
            label={`Level ${level} progress`}
          />
        </div>

        <div className="home-hero-actions">
          {HERO_ACTIONS.map(([tab, label, icon]) => (
            <button
              type="button"
              className="home-hero-action"
              key={tab}
              onClick={() => onNavigate(tab)}
            >
              <span className="home-hero-action-icon" aria-hidden="true">
                <Icon name={icon} />
              </span>
              <span className="home-hero-action-label">{label}</span>
            </button>
          ))}
        </div>

        {readyEggs > 0 ? (
          <div className="home-hero-cta">
            <Button onClick={() => onNavigate("incubation")}>
              {`Hatch ${readyEggs} ready egg${readyEggs > 1 ? "s" : ""}`}
            </Button>
          </div>
        ) : null}
      </header>

      <h2 className="section-title">At a glance</h2>
      <div className="home-bento">
        <article className="home-tile home-tile--feature home-tile--wide home-tile--half">
          <div className="home-tile-head">
            <span className="home-tile-label">Coins</span>
            <span className="home-tile-icon" aria-hidden="true">
              <svg>
                <use href="#i-store"></use>
              </svg>
            </span>
          </div>
          <p className="home-value font-mono">
            {formatNumber(user.balance ?? 0)}
          </p>
          <p className="home-tile-hint">Earned from hunts and tasks</p>
          <button
            type="button"
            className="home-link"
            onClick={() => onNavigate("shop")}
          >
            Open market
          </button>
        </article>

        <article className="home-tile home-tile--wide home-tile--half">
          <div className="home-tile-head">
            <span className="home-tile-label">Collection</span>
            <span className="home-tile-icon" aria-hidden="true">
              <svg>
                <use href="#i-grid"></use>
              </svg>
            </span>
          </div>
          <p className="home-value font-mono">{formatNumber(total)}</p>
          <p className="home-tile-hint">{formatNumber(unique)} unique</p>
          <ProgressBar
            current={percent}
            total={100}
            label={`${percent}% complete`}
            showValue={false}
          />
        </article>

        <article className="home-tile home-tile--full">
          <div className="home-tile-head">
            <span className="home-tile-label">Incubation</span>
            <span className="home-tile-icon" aria-hidden="true">
              <svg>
                <use href="#i-egg"></use>
              </svg>
            </span>
          </div>
          <p className="home-value font-mono">
            {activeIncubations} / {slots}
          </p>
          <p className="home-tile-hint">
            {readyEggs
              ? `${readyEggs} ready to hatch`
              : "Incubation slots in use"}
          </p>
          <button
            type="button"
            className="home-link"
            onClick={() => onNavigate("incubation")}
          >
            Open incubation
          </button>
        </article>

        {partner ? (
          <article className="home-tile home-tile--wide home-partner">
            <img
              className="home-partner-img"
              src={partnerSrc}
              alt={partner.name ?? "Active Pokemon"}
              loading="lazy"
              decoding="async"
            />
            <div className="home-partner-info">
              <p className="home-tile-label">Active partner</p>
              <p className="home-partner-name">{partner.name ?? "Pokemon"}</p>
              <p className="home-tile-hint">
                {partner.level ? `Level ${partner.level}` : "No level yet"}
                {partner.dex ? ` · #${partner.dex}` : ""}
              </p>
              <button
                type="button"
                className="home-link"
                onClick={() => onNavigate("mypokemon")}
              >
                View My Pokemon
              </button>
            </div>
          </article>
        ) : null}
      </div>

      <h2 className="section-title">Quick actions</h2>
      <div className="home-actions">
        {QUICK_ACTIONS.map(([tab, label, hint, icon]) => (
          <button
            type="button"
            className="home-action"
            key={tab}
            onClick={() => onNavigate(tab)}
          >
            <span className="home-action-icon" aria-hidden="true">
              <Icon name={icon} />
            </span>
            <span>
              <strong>{label}</strong>
              <span className="home-action-hint">{hint}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
