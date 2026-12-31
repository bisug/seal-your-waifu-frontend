import { useEffect, useReducer, useState } from "react";
import { apiFetch, getErrorMessage } from "../../shared/api/client.ts";
import { getCurrentUser, refreshUser } from "../../shared/auth/session.ts";
import { tgHaptic, tgSelection } from "../../shared/telegram/mini-app.ts";
import { showToast } from "../../shared/ui/feedback.ts";
import { EmptyState } from "../../entities/character/ui/cards.tsx";
import { SectionHeader, StatTile } from "../../shared/ui/common.tsx";
import { formatNumber } from "../../shared/lib/utils.ts";

const FUSE_TIERS = ["common", "gold", "void", "rare", "legendary"] as const;
const TIER_LABELS: Record<string, string> = {
  common: "Common",
  gold: "Golden",
  void: "Void",
  rare: "Rare",
  legendary: "Legendary",
  celestial: "Celestial",
};
const NEXT_TIER: Record<string, string> = {
  common: "gold",
  gold: "void",
  void: "rare",
  rare: "legendary",
  legendary: "celestial",
};
const LEGACY_TIERS: Record<string, string> = {
  "1": "gold",
  "2": "void",
  "3": "rare",
  "4": "legendary",
  "5": "celestial",
};

function normalizeTier(raw: unknown) {
  const value = String(raw ?? "common").toLowerCase();
  return LEGACY_TIERS[value] ?? (TIER_LABELS[value] ? value : "common");
}

export function remainingMinutes(egg: any, now: number) {
  if (egg.hatch_time && now) {
    const time = new Date(egg.hatch_time).getTime();
    if (Number.isFinite(time))
      return Math.max(0, Math.ceil((time - now) / 60000));
  }
  return Math.max(0, Number(egg.remaining_mins || 0));
}

export function remainingSeconds(egg: any, now: number) {
  if (egg.hatch_time && now) {
    const time = new Date(egg.hatch_time).getTime();
    if (Number.isFinite(time))
      return Math.max(0, Math.ceil((time - now) / 1000));
  }
  return Math.max(0, Math.round(Number(egg.remaining_mins || 0) * 60));
}

export function formatRemaining(seconds: number) {
  const total = Math.max(0, Math.ceil(Number(seconds) || 0));
  if (total <= 0) return "Ready";
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${String(secs).padStart(2, "0")}s`;
  return `${secs}s`;
}

function decorate(user: any, now: number) {
  return (user?.eggs ?? []).map((egg: any, index: number) => {
    const mins = remainingMinutes(egg, now);
    const seconds = remainingSeconds(egg, now);
    const incubating = egg.status === "incubating";
    const tier = normalizeTier(egg.tier);
    const waitMin = Number(egg.wait_min || egg.incubation_minutes || 0);
    const totalSeconds = Math.max(1, waitMin * 60);
    const progress = incubating
      ? seconds <= 0
        ? 100
        : Math.max(
            0,
            Math.min(
              100,
              Math.round(((totalSeconds - seconds) / totalSeconds) * 100),
            ),
          )
      : 0;
    return {
      ...egg,
      index,
      tier,
      tierLabel: TIER_LABELS[tier] ?? "Common",
      remaining: mins,
      remainingSeconds: seconds,
      progress,
      waitMin,
      isReady: incubating && seconds <= 0,
      isIncubating: incubating && seconds > 0,
      isFresh: egg.status === "fresh",
    };
  });
}

function formatPrice(value: unknown) {
  return `${formatNumber(Number(value) || 0)} Coins`;
}

export function HatcheryPage({ context }: { context?: any }) {
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState<string | null>(null);
  const [, rerender] = useReducer((x: number) => x + 1, 0);

  useEffect(() => {
    const timer = globalThis.setInterval(() => setNow(Date.now()), 1000);
    return () => globalThis.clearInterval(timer);
  }, []);

  async function refreshAfter() {
    await refreshUser();
    rerender();
  }

  async function act(path: string, message: string) {
    setBusy(path);
    try {
      const result: any = await apiFetch(path, { method: "POST" });
      showToast(result?.message ?? message, "success");
      await refreshAfter();
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      setBusy(null);
    }
  }

  async function hatchOne(egg: any) {
    if (!egg.id || busy) return;
    setBusy(`hatch:${egg.id}`);
    try {
      const result: any = await apiFetch(`/eggs/hatch/${egg.id}`, {
        method: "POST",
      });
      const name = result?.character?.name;
      tgHaptic("notification", "success");
      showToast(name ? `Hatched ${name}!` : "Egg hatched!", "success");
      await refreshAfter();
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      setBusy(null);
    }
  }

  async function hatchAll(ready: any[]) {
    if (!ready.length || busy) return;
    setBusy("hatch_all");
    tgHaptic("notification", "success");
    const names: string[] = [];
    const errors: string[] = [];
    for (const egg of ready) {
      if (!egg.id) continue;
      try {
        const result: any = await apiFetch(`/eggs/hatch/${egg.id}`, {
          method: "POST",
        });
        if (result?.character?.name) names.push(result.character.name);
      } catch (error) {
        errors.push(getErrorMessage(error));
      }
    }
    if (names.length) {
      const suffix = errors.length ? ` (${errors.length} failed)` : "";
      showToast(
        `Hatched ${names.length}: ${names.join(", ")}${suffix}`,
        errors.length ? "info" : "success",
      );
    } else {
      showToast(errors[0] ?? "No eggs could be hatched.", "error");
    }
    await refreshAfter();
    setBusy(null);
  }

  async function autoIncubate(fresh: any[], slots: number) {
    if (!slots || !fresh.length || busy) return;
    setBusy("auto_incubate");
    tgSelection();
    let count = 0;
    const errors: string[] = [];
    for (const egg of fresh.slice(0, slots)) {
      if (!egg.id) continue;
      try {
        await apiFetch(`/eggs/incubate/${egg.id}`, { method: "POST" });
        count += 1;
      } catch (error) {
        errors.push(getErrorMessage(error));
      }
    }
    if (count)
      showToast(
        `Started incubation for ${count} egg${count > 1 ? "s" : ""}.`,
        "success",
      );
    else showToast(errors[0] ?? "No eggs could be incubated.", "error");
    await refreshAfter();
    setBusy(null);
  }

  const user = getCurrentUser() ?? context?.user;
  const eggs = decorate(user, now);
  const ready = eggs.filter((egg: any) => egg.isReady);
  const incubating = eggs.filter((egg: any) => egg.isIncubating);
  const fresh = eggs.filter((egg: any) => egg.isFresh);
  const others = eggs.filter(
    (egg: any) => !egg.isReady && !egg.isIncubating && !egg.isFresh,
  );
  const totalSlots = Math.max(1, Number(user?.stats?.incubation_slots ?? 1));
  const occupied = incubating.length + ready.length;
  const slots = Math.max(0, totalSlots - occupied);

  function eggCard(egg: any) {
    const wait = Number(egg.wait_min || egg.incubation_minutes || 0);
    const base = Number(
      egg.base_wait_min || egg.incubation_base_minutes || wait,
    );
    const boosted = wait > 0 && base > wait;
    const id = egg.id ?? "";
    const disabled = !id || Boolean(busy);
    return (
      <article
        className={`egg-card ${egg.isReady ? "egg-card--ready" : ""}`}
        data-tier={egg.tier}
        data-egg-card={id}
        key={String(id || egg.index)}
      >
        <div className="egg-card-icon" aria-hidden="true">
          <svg>
            <use href="#i-egg"></use>
          </svg>
        </div>
        <div className="egg-card-body">
          <div className="egg-card-head">
            <h3 className="egg-card-name">{egg.name ?? "Egg"}</h3>
            <span className="egg-tier" data-tier={egg.tier}>
              {egg.tierLabel}
            </span>
          </div>
          <div className="egg-card-chips">
            {egg.isReady ? (
              <span className="chip chip--active">Ready</span>
            ) : null}
            {egg.isIncubating ? <span className="chip">Incubating</span> : null}
            {boosted ? (
              <span className="chip chip--active">
                Boosted {wait}/{base}m
              </span>
            ) : null}
            {egg.is_corrupted ? (
              <span className="chip chip--danger">Corrupted</span>
            ) : null}
          </div>
          {egg.isIncubating || egg.isReady ? (
            <div className="egg-progress">
              <div
                className="egg-progress-track"
                role="progressbar"
                aria-label={`${egg.name ?? "Egg"} incubation progress`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={egg.progress}
                data-egg-progress={id}
              >
                <span
                  style={{ transform: `scaleX(${egg.progress / 100})` }}
                ></span>
              </div>
              <div className="egg-progress-meta">
                <span data-remaining={id}>
                  {egg.isReady
                    ? "Ready to hatch"
                    : formatRemaining(egg.remainingSeconds)}
                </span>
                <span data-progress-label={id}>{egg.progress}%</span>
              </div>
            </div>
          ) : (
            <p className="egg-card-hint">
              {egg.isReady
                ? "Incubation complete. Hatch it to reveal your character."
                : egg.isFresh && egg.is_corrupted
                  ? "Corrupted eggs can explode on hatch. Purify first to make it safe."
                  : egg.isFresh && slots <= 0
                    ? "All incubators are busy. Hatch a ready egg to free a slot."
                    : egg.isFresh
                      ? `${wait || 0} min incubation cycle`
                      : ""}
            </p>
          )}
        </div>
        {egg.isFresh || egg.isReady ? (
          <div className="egg-card-actions">
            {egg.isFresh ? (
              <>
                <button
                  type="button"
                  className="button button--small"
                  data-egg="incubate"
                  data-id={id}
                  disabled={disabled || slots <= 0}
                  onClick={() => {
                    tgSelection();
                    void act(`/eggs/incubate/${id}`, "Done.");
                  }}
                >
                  Incubate
                </button>
                {egg.is_corrupted ? (
                  <button
                    type="button"
                    className="button button--small button--ghost"
                    data-egg="purify"
                    data-id={id}
                    disabled={disabled}
                    onClick={() => {
                      tgSelection();
                      void act(`/eggs/purify/${id}`, "Done.");
                    }}
                  >
                    Purify · {formatPrice(egg.purify_price)}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="button button--small button--ghost"
                  data-egg="sell"
                  data-id={id}
                  disabled={disabled}
                  onClick={() => {
                    tgSelection();
                    void act(`/eggs/sell/${id}`, "Done.");
                  }}
                >
                  Sell · {formatPrice(egg.sell_price)}
                </button>
              </>
            ) : null}
            {egg.isReady ? (
              <button
                type="button"
                className="button button--small"
                data-egg="hatch"
                data-id={id}
                disabled={disabled}
                onClick={() => {
                  tgSelection();
                  void hatchOne(egg);
                }}
              >
                Hatch
              </button>
            ) : null}
          </div>
        ) : null}
      </article>
    );
  }

  function section(title: string, items: any[]) {
    if (!items.length) return null;
    return (
      <section className="egg-section">
        <h2 className="section-title">{title}</h2>
        <div className="egg-list">{items.map((egg) => eggCard(egg))}</div>
      </section>
    );
  }

  const incubatableFresh = fresh.filter((egg: any) => !egg.is_corrupted);
  const fusionGroups = FUSE_TIERS.map((tier) => ({
    tier,
    count: incubatableFresh.filter((egg: any) => egg.tier === tier).length,
    next: NEXT_TIER[tier],
  })).filter((group) => group.count > 0);

  return (
    <section className="page-shell page-shell--narrow">
      <SectionHeader
        kicker="Hatchery"
        title="Incubation"
        description="Incubate eggs, hatch characters, and fuse duplicates."
      />

      <section className="incubation-overview" aria-label="Incubator status">
        <div className="incubation-overview-head">
          <div>
            <h2 className="section-title">Incubators</h2>
            <p className="text-meta">
              {occupied} of {totalSlots} in use
            </p>
          </div>
          <div
            className="incubation-slot-row"
            role="img"
            aria-label={`${occupied} of ${totalSlots} incubators in use`}
          >
            {Array.from({ length: totalSlots }, (_, index) => {
              const state =
                index < ready.length
                  ? "ready"
                  : index < occupied
                    ? "active"
                    : "free";
              return (
                <span
                  className={`incubation-slot incubation-slot--${state}`}
                  aria-hidden="true"
                  key={index}
                >
                  <svg>
                    <use href="#i-egg"></use>
                  </svg>
                </span>
              );
            })}
          </div>
        </div>
        <div className="stat-grid">
          <StatTile label="Ready" value={ready.length} />
          <StatTile
            label="Incubating"
            value={`${incubating.length} / ${totalSlots}`}
          />
          <StatTile label="Fresh" value={fresh.length} />
          <StatTile label="Free slots" value={slots} />
        </div>
        {ready.length || (slots && incubatableFresh.length) ? (
          <div className="button-row">
            {ready.length ? (
              <button
                type="button"
                className="button"
                data-action="hatch-all"
                disabled={Boolean(busy)}
                onClick={() => void hatchAll(ready)}
              >
                {busy === "hatch-all"
                  ? "Hatching..."
                  : `Hatch all (${ready.length})`}
              </button>
            ) : null}
            {slots && incubatableFresh.length ? (
              <button
                type="button"
                className="button button--ghost"
                data-action="auto-incubate"
                disabled={Boolean(busy)}
                onClick={() => void autoIncubate(incubatableFresh, slots)}
              >
                {busy === "auto-incubate"
                  ? "Incubating..."
                  : `Auto incubate (${Math.min(slots, incubatableFresh.length)})`}
              </button>
            ) : null}
          </div>
        ) : null}
      </section>

      {fusionGroups.length ? (
        <section className="egg-section">
          <h2 className="section-title">Fusion</h2>
          <p className="page-description">
            Combine 3 clean fresh eggs of the same tier into one egg of the next
            tier.
          </p>
          <div className="fusion-grid">
            {fusionGroups.map((group) => {
              const canFuse = group.count >= 3 && !busy;
              return (
                <article className="fusion-card" key={group.tier}>
                  <div className="fusion-head">
                    <span className="egg-tier" data-tier={group.tier}>
                      {TIER_LABELS[group.tier]}
                    </span>
                    <span className="text-meta font-mono">
                      {group.count} / 3
                    </span>
                  </div>
                  <p className="fusion-hint">
                    Next: {TIER_LABELS[group.next]} Egg
                  </p>
                  <button
                    type="button"
                    className={`button button--small ${group.count >= 3 ? "" : "button--ghost"}`}
                    data-fuse={group.tier}
                    disabled={!canFuse}
                    onClick={() =>
                      void act(`/eggs/fuse/${group.tier}`, "Eggs fused.")
                    }
                  >
                    Fuse 3
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {eggs.length ? (
        <>
          {section("Ready to hatch", ready)}
          {section("Incubating", incubating)}
          {section("Fresh eggs", fresh)}
          {section("Other", others)}
        </>
      ) : (
        <EmptyState
          title="No eggs yet"
          message="Hunt in the group chat or claim daily rewards to find eggs."
        />
      )}
    </section>
  );
}
