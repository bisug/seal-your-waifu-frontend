import {
  FALLBACK_IMAGE,
  formatNumber,
  getCharacterImageUrl,
  isSoldOut,
} from "../../../shared/lib/utils.ts";
import {
  formatDex,
  pokemonName,
  pokemonSprite,
  typeBadges,
} from "../../pokemon/model/pokemon-meta.tsx";

function CharacterCard({
  character,
  index = 0,
  onOpen,
}: {
  character: any;
  index?: number;
  onOpen: (id: string) => void;
}) {
  const id = String(character.id ?? "");
  const src = getCharacterImageUrl(character) || FALLBACK_IMAGE;
  const soldOut = isSoldOut(character);
  const count = Number(character.count ?? 0);
  const price = Number(character.price ?? 0);
  const feature = index % 5 === 0;
  return (
    <button
      type="button"
      className={`char-card ${feature ? "char-card--feature" : ""} ${soldOut ? "char-card--sold" : ""}`}
      data-char-id={id}
      onClick={() => id && onOpen(id)}
    >
      <span className="char-frame">
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={(e) => {
            const img = e.currentTarget;
            if ((img as any).dataset.fallbackApplied) return;
            (img as any).dataset.fallbackApplied = "1";
            img.src = FALLBACK_IMAGE;
          }}
        />
      </span>
      <span className="card-info">
        <span className="card-name">{character.name ?? "Unknown"}</span>
        <span className="card-meta">
          <span className="char-id">{id ? `#${id}` : ""}</span>
          <span className="card-badges">
            {character.owned ? (
              <span className="card-owned" role="img" aria-label="Owned">
                <svg
                  aria-hidden="true"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M5 12l5 5L20 7" />
                </svg>
              </span>
            ) : null}
            {soldOut ? (
              <span className="card-chip card-chip--danger">Depleted</span>
            ) : character.owned && count > 1 ? (
              <span className="card-chip">x{count}</span>
            ) : price > 0 && !character.owned ? (
              <span className="card-price">{formatNumber(price)} Coins</span>
            ) : null}
          </span>
        </span>
      </span>
    </button>
  );
}

export function CharacterGrid({
  items,
  onOpen,
}: {
  items: any[];
  onOpen: (id: string) => void;
}) {
  return (
    <div className="card-grid">
      {items.map((item, index) => (
        <CharacterCard
          key={String(item.id ?? index)}
          character={item}
          index={index}
          onOpen={onOpen}
        />
      ))}
    </div>
  );
}

function PokemonCard({
  pokemon,
  onOpen,
}: {
  pokemon: any;
  onOpen: (dex: number) => void;
}) {
  const dex = Number(pokemon.dex ?? 0);
  const src = pokemonSprite(pokemon);
  const name = pokemonName(pokemon);
  const owned = Boolean(pokemon.owned);
  const active = Boolean(pokemon.is_active);
  const level = Number(pokemon.level ?? 0);
  const xpNeeded = Math.max(1, Number(pokemon.xp_needed || level * 100 || 100));
  const xpPercent = Math.max(
    0,
    Math.min(100, Math.round((Number(pokemon.xp || 0) / xpNeeded) * 100)),
  );
  const label = [
    name,
    `#${formatDex(dex)}`,
    owned
      ? active
        ? "active partner"
        : `owned, level ${level}`
      : "not caught",
  ].join(", ");
  return (
    <button
      type="button"
      className={`poke-card ${owned ? "poke-card--owned" : ""} ${active ? "poke-card--active" : ""}`}
      data-dex={dex}
      aria-label={label}
      onClick={() => dex && onOpen(dex)}
    >
      <span className="poke-card-media">
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={(e) => {
            const img = e.currentTarget;
            if ((img as any).dataset.fallbackApplied) return;
            (img as any).dataset.fallbackApplied = "1";
            img.src = FALLBACK_IMAGE;
          }}
        />
        <span className="poke-dex font-mono">#{formatDex(dex)}</span>
        {active ? (
          <span className="poke-flag poke-flag--active">Partner</span>
        ) : owned ? (
          <span className="poke-flag poke-flag--owned" aria-hidden="true">
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 12l5 5L20 7" />
            </svg>
          </span>
        ) : null}
      </span>
      <span className="poke-card-body">
        <span className="poke-name">{name}</span>
        <span className="poke-types">{typeBadges(pokemon.types)}</span>
        {level > 0 ? (
          <span className="poke-level">
            <span>
              Lv.{level}
              {owned ? <> · {xpPercent}%</> : null}
            </span>
            {owned ? (
              <span className="poke-xp" aria-hidden="true">
                <span style={{ inlineSize: `${xpPercent}%` }}></span>
              </span>
            ) : null}
          </span>
        ) : null}
      </span>
    </button>
  );
}

export function PokemonGrid({
  items,
  onOpen,
}: {
  items: any[];
  onOpen: (dex: number) => void;
}) {
  return (
    <div className="poke-grid">
      {items.map((item) => (
        <PokemonCard
          key={String(item.dex ?? item.name)}
          pokemon={item}
          onOpen={onOpen}
        />
      ))}
    </div>
  );
}

export function LoadingGrid({
  count = 12,
  pokemon = false,
}: {
  count?: number;
  pokemon?: boolean;
}) {
  const skeleton = (index: number) => {
    if (pokemon)
      return (
        <article className="skeleton-card skeleton-card--square" key={index}>
          <span className="skeleton-media"></span>
          <span className="skeleton-line skeleton-line--short"></span>
        </article>
      );
    if (index % 5 === 0)
      return (
        <article className="skeleton-card skeleton-card--feature" key={index}>
          <span className="skeleton-media"></span>
          <span className="skeleton-copy">
            <span className="skeleton-line"></span>
            <span className="skeleton-line skeleton-line--short"></span>
          </span>
        </article>
      );
    return (
      <article className="skeleton-card" key={index}>
        <span className="skeleton-media"></span>
        <span className="skeleton-line"></span>
        <span className="skeleton-line skeleton-line--short"></span>
      </article>
    );
  };
  return (
    <div className="loading-region">
      <p className="loading-note" role="status">
        Loading...
      </p>
      <div
        className={`${pokemon ? "poke-grid" : "card-grid"} skeleton-grid`}
        aria-busy="true"
        inert
        aria-hidden="true"
      >
        {Array.from({ length: count }, (_, index) => skeleton(index))}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-mark" aria-hidden="true">
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="8" />
          <path d="M8 12h8" />
        </svg>
      </div>
      <h2 className="empty-title">{title}</h2>
      <p className="empty-message">{message}</p>
      {action ? <div className="empty-action">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  message,
  actionLabel = "Try again",
  onRetry,
}: {
  message: string;
  actionLabel?: string;
  onRetry: () => void;
}) {
  return (
    <div className="empty-state">
      <h2 className="empty-title">Something went wrong</h2>
      <p className="empty-message">{message}</p>
      <button type="button" className="button" onClick={onRetry}>
        {actionLabel}
      </button>
    </div>
  );
}
