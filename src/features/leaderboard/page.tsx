import { useEffect, useRef, useState } from "react";
import {
  config,
  getSessionToken,
  invalidateQueries,
  secureInit,
} from "../../shared/api/client.ts";
import { useResource } from "../../shared/api/use-resource.ts";
import { tgSelection } from "../../shared/telegram/mini-app.ts";
import { ErrorState } from "../../entities/character/ui/cards.tsx";
import { formatNumber } from "../../shared/lib/utils.ts";
import {
  Table,
  TableWrap,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from "../../shared/ui/table.tsx";

const METRICS = [
  ["harem", "Archive"],
  ["shards", "Coins"],
  ["level", "Level"],
  ["guesses", "Intel"],
] as const;

function displayName(user: any, index: number) {
  const name = (user.full_name || user.first_name || "").trim();
  if (name && name.toLowerCase() !== "user") return name;
  if (user.username) return user.username;
  return `Operator ${String(user.id || index + 1)
    .slice(-4)
    .toUpperCase()}`;
}

function wsUrl() {
  const base =
    config.API_BASE ||
    `${globalThis.window?.location?.protocol ?? "https:"}//${globalThis.window?.location?.host ?? ""}`;
  return `${base.replace(/^http/, "ws").replace(/\/$/, "")}/api/${config.API_PREFIX}/ws/leaderboard`;
}

export function LeaderboardPage({ context }: { context: any }) {
  const user = context?.user;
  const [metric, setMetric] = useState<string>("harem");
  const [visible, setVisible] = useState(50);
  const [live, setLive] = useState(false);
  const { data, error, refresh } = useResource<any[]>(
    `/leaderboard?metric=${metric}`,
  );
  const lastRefresh = useRef(0);
  const cooldownTimer = useRef<number | null>(null);

  useEffect(() => {
    let socket: WebSocket | null = null;
    let disposed = false;
    let reconnectAttempts = 0;
    let reconnectTimer: number | null = null;

    function scheduleRefresh() {
      const now = Date.now();
      const elapsed = now - lastRefresh.current;
      if (elapsed >= 2000) {
        lastRefresh.current = now;
        invalidateQueries([`/leaderboard?metric=${metric}`]);
        void refresh(true).catch(() => {});
        return;
      }
      if (!cooldownTimer.current) {
        cooldownTimer.current = globalThis.setTimeout(() => {
          cooldownTimer.current = null;
          lastRefresh.current = Date.now();
          invalidateQueries([`/leaderboard?metric=${metric}`]);
          void refresh(true).catch(() => {});
        }, 2000 - elapsed) as unknown as number;
      }
    }

    function connect() {
      const token = getSessionToken();
      if (!token || disposed) return;
      try {
        // Backend authenticates in the handshake; a post-open auth message is too late.
        socket = new WebSocket(wsUrl(), [`seal-token.${token}`]);
        socket.onopen = () => {
          if (socket?.readyState === WebSocket.OPEN) {
            setLive(true);
            reconnectAttempts = 0;
          }
        };
        socket.onmessage = (event) => {
          try {
            if (JSON.parse(event.data)?.type === "leaderboard_update")
              scheduleRefresh();
          } catch {
            /* ignore */
          }
        };
        socket.onclose = (event) => {
          setLive(false);
          if (disposed || reconnectAttempts >= 3) return;
          reconnectAttempts += 1;
          const reauth =
            event.code === 4001
              ? secureInit().catch(() => null)
              : Promise.resolve();
          void reauth.then(() => {
            if (!disposed)
              reconnectTimer = globalThis.setTimeout(
                connect,
                10000,
              ) as unknown as number;
          });
        };
        socket.onerror = () => socket?.close();
      } catch {
        /* ignore */
      }
    }

    connect();
    return () => {
      disposed = true;
      if (reconnectTimer) globalThis.clearTimeout(reconnectTimer);
      if (cooldownTimer.current) {
        globalThis.clearTimeout(cooldownTimer.current);
        cooldownTimer.current = null;
      }
      socket?.close();
    };
  }, [metric, refresh]);

  const rows = (data ?? []).slice(0, visible);
  const metricLabel = METRICS.find(([id]) => id === metric)?.[1] ?? "Score";

  if (error && !data)
    return (
      <section className="page-shell">
        <p className="page-kicker">Rankings</p>
        <h1 className="page-title">Leaderboard</h1>
        <ErrorState message={error} onRetry={() => void refresh(true)} />
      </section>
    );

  return (
    <section className="page-shell">
      <header className="page-header">
        <div>
          <p className="page-kicker">Rankings</p>
          <h1 className="page-title">Leaderboard</h1>
          <p className="page-description">
            {live ? (
              <>
                <span className="live-dot" role="img" aria-label="Live"></span>{" "}
                Live updates
              </>
            ) : (
              "Top collectors"
            )}
          </p>
        </div>
      </header>
      <div className="chip-row">
        {METRICS.map(([id, label]) => (
          <button
            type="button"
            key={id}
            className={`chip ${metric === id ? "chip--active" : ""}`}
            onClick={() => {
              tgSelection();
              setMetric(id);
              setVisible(50);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {!data && !error ? (
        <p className="empty-message">Loading rankings...</p>
      ) : rows.length ? (
        <TableWrap className="leaderboard-table">
          <Table aria-label="Leaderboard rankings">
            <THead>
              <TR>
                <TH className="is-center" style={{ width: 72 }}>
                  Rank
                </TH>
                <TH>Operator</TH>
                <TH className="is-right">{metricLabel}</TH>
              </TR>
            </THead>
            <TBody>
              {rows.map((entry: any, index: number) => {
                const me = String(entry.id) === String(user?.id);
                return (
                  <TR
                    key={String(entry.id ?? index)}
                    className={me ? "is-me" : ""}
                  >
                    <TD className="is-center is-muted font-mono">
                      {entry.rank ?? index + 1}
                    </TD>
                    <TD className="is-strong">
                      <span className="leader-name">
                        {displayName(entry, index)}
                      </span>
                    </TD>
                    <TD className="is-right font-mono">
                      {formatNumber(entry.value ?? 0)}
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </TableWrap>
      ) : (
        <p className="empty-message">No rankings yet.</p>
      )}
      {(data?.length ?? 0) > visible ? (
        <button
          type="button"
          className="button button--wide button--ghost"
          onClick={() => setVisible((v) => v + 50)}
        >
          Show more
        </button>
      ) : null}
    </section>
  );
}
