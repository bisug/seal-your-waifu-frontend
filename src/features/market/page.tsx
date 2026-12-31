import { useEffect, useMemo, useRef, useState } from "react";
import { apiFetch, invalidateQueries } from "../../shared/api/client.ts";
import { refreshUser } from "../../shared/auth/session.ts";
import { load } from "../../shared/api/cache.ts";
import { tgSelection } from "../../shared/telegram/mini-app.ts";
import { showToast } from "../../shared/ui/feedback.ts";
import { showCharacterPreview } from "../../entities/character/ui/character-preview.tsx";
import {
  CharacterGrid,
  EmptyState,
  ErrorState,
  LoadingGrid,
} from "../../entities/character/ui/cards.tsx";
import {
  formatNumber,
  getStockRemaining,
  isSoldOut,
} from "../../shared/lib/utils.ts";
import { Icon } from "../../shared/ui/primitives.tsx";

function countdown(resetAt: string | null | undefined, now: number) {
  if (!resetAt) return "--:--";
  const time = new Date(resetAt).getTime();
  if (!Number.isFinite(time)) return "--:--";
  const diff = Math.max(0, time - now);
  const hours = Math.floor(diff / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  const seconds = Math.floor((diff % 60_000) / 1000);
  if (hours <= 0 && minutes <= 0 && seconds <= 10) return "RESETTING";
  if (hours <= 0) return `${minutes}m ${seconds}s`;
  return `${hours}h ${minutes}m`;
}

export function MarketPage({ context }: { context: any }) {
  const [hub, setHub] = useState<any>(null);
  const [characters, setCharacters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [affordableOnly, setAffordableOnly] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const resetFired = useRef("");
  const user = context?.user;

  async function fetchData(force = false) {
    const [hubData, list] = await Promise.all([
      load("/shop/hub", () => apiFetch("/shop/hub"), { force, ttl: 60_000 }),
      load("/shop/characters", () => apiFetch("/shop/characters"), {
        force,
        ttl: 60_000,
      }),
    ]);
    setHub(hubData);
    setCharacters(Array.isArray(list) ? list : []);
  }

  async function loadData(force = false) {
    setLoading(true);
    setError(null);
    try {
      await fetchData(force);
    } catch (cause: any) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const timer = globalThis.setInterval(() => setNow(Date.now()), 1000);
    return () => globalThis.clearInterval(timer);
  }, []);

  const items = useMemo(() => {
    const ownedIds = new Set(
      (user?.characters ?? []).map((c: any) => String(c.id)),
    );
    const coins = Number(hub?.balance ?? 0);
    const prepared = characters.map((char) => {
      const remaining = getStockRemaining(char);
      return {
        ...char,
        owned: Boolean(char.owned || ownedIds.has(String(char.id))),
        sold_out: isSoldOut(char),
        stock_remaining: remaining ?? char.stock_remaining,
      };
    });
    prepared.sort((a: any, b: any) => {
      const rank = (char: any) => {
        if (char.owned) return 3;
        if (isSoldOut(char)) return 4;
        return Number(char.price ?? 0) <= coins ? 1 : 2;
      };
      return rank(a) - rank(b) || Number(a.price ?? 0) - Number(b.price ?? 0);
    });
    return affordableOnly
      ? prepared.filter(
          (c: any) =>
            !c.owned && !isSoldOut(c) && Number(c.price ?? 0) <= coins,
        )
      : prepared;
  }, [characters, user?.characters, hub?.balance, affordableOnly]);

  async function buy(character: any) {
    const id = String(character?.id ?? "");
    if (!id || buyingId) return;
    setBuyingId(id);
    try {
      await apiFetch(`/shop/buy/character/${character.id}`, { method: "POST" });
      invalidateQueries(["/shop", "/me"]);
      await Promise.allSettled([refreshUser(), loadData(true)]);
      showToast(`${character.name} added to your collection.`, "success");
    } catch (cause: any) {
      showToast(
        cause instanceof Error ? cause.message : "Purchase failed.",
        "error",
      );
    } finally {
      setBuyingId(null);
    }
  }

  async function preview(character: any) {
    const purchasable = !character.owned && !isSoldOut(character);
    const confirmed = await showCharacterPreview(character, {
      actionLabel: purchasable ? "Confirm" : "",
      cancelLabel: purchasable ? "Cancel" : "Close",
    });
    if (confirmed) await buy(character);
  }

  function onOpen(id: string) {
    const character = items.find((c: any) => String(c.id) === id);
    if (!character) return;
    void preview(character);
  }

  if (loading && !characters.length) {
    return (
      <section className="page-shell">
        <LoadingGrid count={12} />
      </section>
    );
  }
  if (error && !characters.length) {
    return (
      <section className="page-shell">
        <h1 className="page-title">Market</h1>
        <ErrorState message={error} onRetry={() => void loadData(true)} />
      </section>
    );
  }

  const allBase = (characters || []).map((char) => ({
    ...char,
    owned:
      Number(char.count ?? 0) > 0 ||
      (user?.characters ?? []).some(
        (c: any) => String(c.id) === String(char.id),
      ),
  }));
  const available = allBase.filter(
    (c: any) => !c.owned && !isSoldOut(c),
  ).length;
  const affordable = allBase.filter(
    (c: any) => Number(c.price ?? 0) <= Number(hub?.balance ?? 0),
  ).length;

  return (
    <section className="page-shell">
      <header className="page-header">
        <div>
          <p className="page-kicker">Trading desk</p>
          <h1 className="page-title">Market</h1>
          <p className="page-description">
            Rotating stock. Next reset in{" "}
            <span className="font-mono" data-countdown>
              {countdown(hub?.reset_at, now)}
            </span>
            .
          </p>
        </div>
        <button
          type="button"
          className="icon-button"
          data-action="refresh"
          aria-label="Refresh market"
          onClick={() => {
            tgSelection();
            void loadData(true);
          }}
        >
          <Icon name="i-refresh" />
        </button>
      </header>
      <div className="hub-strip">
        <span>
          Coins{" "}
          <strong className="font-mono">
            {formatNumber(hub?.balance ?? 0)}
          </strong>
        </span>
        <span>
          Available <strong className="font-mono">{available}</strong>
        </span>
        <span>
          Affordable <strong className="font-mono">{affordable}</strong>
        </span>
        <span>
          Showing <strong className="font-mono">{items.length}</strong>
        </span>
      </div>
      <div className="filter-panel">
        <div className="filter-row">
          <label>
            <input
              type="checkbox"
              data-action="affordable"
              checked={affordableOnly}
              onChange={(e) => {
                setAffordableOnly(e.target.checked);
                tgSelection();
              }}
            />
            <span>Affordable only</span>
          </label>
        </div>
      </div>
      {items.length ? (
        <CharacterGrid items={items} onOpen={onOpen} />
      ) : (
        <EmptyState
          title="Nothing here"
          message="No characters match this filter."
        />
      )}
    </section>
  );
}
