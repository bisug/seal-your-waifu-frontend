import { useEffect, useState } from "react";
import {
  apiFetch,
  getErrorMessage,
  invalidateQueries,
} from "../../shared/api/client.ts";
import { refreshUser } from "../../shared/auth/session.ts";
import { useResource } from "../../shared/api/use-resource.ts";
import { tgSelection } from "../../shared/telegram/mini-app.ts";
import { showToast } from "../../shared/ui/feedback.ts";
import { ErrorState, LoadingGrid } from "../../entities/character/ui/cards.tsx";
import { SectionHeader } from "../../shared/ui/common.tsx";
import {
  FALLBACK_IMAGE,
  getCharacterImageUrl,
} from "../../shared/lib/utils.ts";

function Thumb({
  character,
  selected = false,
  action,
  id,
  onClick,
}: {
  character: any;
  selected?: boolean;
  action?: string;
  id?: string;
  onClick?: () => void;
}) {
  const src = getCharacterImageUrl(character) || FALLBACK_IMAGE;
  const className = `trade-thumb ${selected ? "trade-thumb--selected" : ""}`;
  const content = (
    <>
      <img
        src={src}
        alt=""
        loading="lazy"
        onError={(e) => {
          const img = e.currentTarget;
          if ((img as any).dataset.fallbackApplied) return;
          (img as any).dataset.fallbackApplied = "1";
          img.src = FALLBACK_IMAGE;
        }}
      />
      <span className="trade-thumb-name">{character?.name ?? "Unknown"}</span>
    </>
  );
  if (!onClick)
    return (
      <div className={className} aria-label={character?.name ?? "Character"}>
        {content}
      </div>
    );
  const props: any = { type: "button", className, onClick };
  if (action === "their-pick") props["data-their-pick"] = id;
  if (action === "my-pick") props["data-my-pick"] = id;
  return <button {...props}>{content}</button>;
}

export function TradingPage({ context }: { context: any }) {
  const user = context?.user;
  const myId = Number(user?.id);
  const offers = useResource<any[]>("/trade/offers");
  const [tab, setTab] = useState<"inbox" | "sent" | "new">("inbox");
  const [targetId, setTargetId] = useState("");
  const [targetChars, setTargetChars] = useState<any[]>([]);
  const [targetSearch, setTargetSearch] = useState("");
  const [myChars, setMyChars] = useState<any[]>([]);
  const [mySearch, setMySearch] = useState("");
  const [theirPick, setTheirPick] = useState<string | null>(null);
  const [myPick, setMyPick] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const list = (offers.data ?? []) as any[];
  const inbox = list.filter((offer) => Number(offer.receiver_id) === myId);
  const sent = list.filter((offer) => Number(offer.sender_id) === myId);

  async function loadMy() {
    try {
      const data: any = await apiFetch("/harem?limit=50");
      setMyChars(data.items ?? []);
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    }
  }

  useEffect(() => {
    if (tab === "new" && !myChars.length) void loadMy();
  }, [tab]); // eslint-disable-line

  async function loadTarget() {
    const id = Number(targetId.trim());
    if (!id) return;
    setBusy("load-target");
    try {
      const data: any = await apiFetch(`/harem/${id}?limit=50`);
      const items = data.items ?? [];
      setTargetChars(items);
      setTheirPick(null);
      if (!items.length)
        showToast("This operator has no characters to trade.", "info");
    } catch (error) {
      setTargetChars([]);
      showToast(getErrorMessage(error), "error");
    } finally {
      setBusy(null);
    }
  }

  async function respond(id: string, action: string) {
    setBusy(id);
    try {
      await apiFetch(`/trade/respond/${id}`, {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      showToast(
        action === "accept"
          ? "Trade accepted. Characters swapped."
          : "Trade rejected.",
        "success",
      );
      if (action === "accept") {
        invalidateQueries(["/harem"]);
        await refreshUser();
      }
      await offers.refresh(true);
    } catch (error) {
      showToast(getErrorMessage(error), "error");
      await offers.refresh(true).catch(() => {});
    } finally {
      setBusy(null);
    }
  }

  async function send() {
    const receiver = Number(targetId.trim());
    if (!receiver || !myPick || !theirPick) return;
    setBusy("send");
    try {
      await apiFetch("/trade/offer", {
        method: "POST",
        body: JSON.stringify({
          receiver_id: receiver,
          sender_char_id: myPick,
          receiver_char_id: theirPick,
        }),
      });
      showToast("Trade offer sent. It expires in 24h.", "success");
      setTab("sent");
      setTheirPick(null);
      setMyPick(null);
      await offers.refresh(true);
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      setBusy(null);
    }
  }

  function filtered(items: any[], query: string) {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (char) =>
        String(char.name ?? "")
          .toLowerCase()
          .includes(q) ||
        String(char.anime ?? "")
          .toLowerCase()
          .includes(q),
    );
  }

  const targets = filtered(targetChars, targetSearch);
  const mine = filtered(myChars, mySearch);
  const shown = tab === "inbox" ? inbox : sent;

  return (
    <section className="page-shell page-shell--narrow">
      <SectionHeader
        title="Trading"
        description="Swap characters with other collectors"
      />
      <div
        className="segmented segmented--three"
        role="group"
        aria-label="Trade tabs"
      >
        <button
          type="button"
          data-trade-tab="inbox"
          aria-pressed={tab === "inbox"}
          onClick={() => {
            tgSelection();
            setTab("inbox");
          }}
        >
          Inbox ({inbox.length})
        </button>
        <button
          type="button"
          data-trade-tab="sent"
          aria-pressed={tab === "sent"}
          onClick={() => {
            tgSelection();
            setTab("sent");
          }}
        >
          Sent ({sent.length})
        </button>
        <button
          type="button"
          data-trade-tab="new"
          aria-pressed={tab === "new"}
          onClick={() => {
            tgSelection();
            setTab("new");
          }}
        >
          New trade
        </button>
      </div>

      {tab === "new" ? (
        <>
          <div className="panel">
            <span className="stat-label">1. Player's Telegram ID</span>
            <div className="inline-form">
              <input
                type="number"
                min="1"
                value={targetId}
                data-field="target-id"
                placeholder="Telegram user ID"
                aria-label="Player Telegram user ID"
                onChange={(e) => setTargetId(e.target.value)}
              />
              <button
                type="button"
                className="button button--small"
                data-action="load-target"
                disabled={!targetId.trim() || busy === "load-target"}
                onClick={() => void loadTarget()}
              >
                {busy === "load-target" ? "Loading..." : "Load"}
              </button>
            </div>
          </div>

          <section className="trade-picker">
            <h2 className="section-title">2. Their character</h2>
            <label className="search-field">
              <span className="visually-hidden">Search their characters</span>
              <input
                type="search"
                value={targetSearch}
                data-field="target-search"
                placeholder="Search their collection..."
                onChange={(e) => setTargetSearch(e.target.value)}
              />
            </label>
            <div className="trade-grid">
              {targets.length ? (
                targets.map((char) => (
                  <Thumb
                    key={String(char.id)}
                    character={char}
                    selected={theirPick === String(char.id)}
                    action="their-pick"
                    id={String(char.id)}
                    onClick={() => {
                      tgSelection();
                      setTheirPick(String(char.id));
                    }}
                  />
                ))
              ) : (
                <p className="empty-message">
                  {targetChars.length
                    ? "No match."
                    : "Load a player to see their characters."}
                </p>
              )}
            </div>
          </section>

          <section className="trade-picker">
            <h2 className="section-title">3. Your character</h2>
            <label className="search-field">
              <span className="visually-hidden">Search your characters</span>
              <input
                type="search"
                value={mySearch}
                data-field="my-search"
                placeholder="Search your collection..."
                onChange={(e) => setMySearch(e.target.value)}
              />
            </label>
            <div className="trade-grid">
              {mine.length ? (
                mine.map((char) => (
                  <Thumb
                    key={String(char.id)}
                    character={char}
                    selected={myPick === String(char.id)}
                    action="my-pick"
                    id={String(char.id)}
                    onClick={() => {
                      tgSelection();
                      setMyPick(String(char.id));
                    }}
                  />
                ))
              ) : (
                <p className="empty-message">
                  {myChars.length ? "No match." : "No characters to offer."}
                </p>
              )}
            </div>
          </section>

          <button
            type="button"
            className="button button--wide"
            data-action="send"
            disabled={!theirPick || !myPick || !targetId || busy === "send"}
            onClick={() => void send()}
          >
            {busy === "send" ? "Sending..." : "Send trade offer"}
          </button>
        </>
      ) : offers.error && !shown.length ? (
        <ErrorState
          message={offers.error}
          onRetry={() => void offers.refresh(true)}
        />
      ) : offers.loading && !offers.data ? (
        <LoadingGrid count={3} />
      ) : shown.length ? (
        <div className="trade-list">
          {shown.map((offer: any) => {
            const isReceiver = tab === "inbox";
            return (
              <article className="panel trade-offer" key={offer.id}>
                <div className="group-head">
                  <span className="text-meta">
                    {isReceiver
                      ? `From ${offer.sender_name ?? "?"}`
                      : `To ${offer.receiver_name ?? "?"}`}
                  </span>
                  <span className="chip">{offer.status ?? "pending"}</span>
                </div>
                <div className="trade-swap">
                  <div>
                    <span className="text-meta">
                      {isReceiver ? "They give" : "You give"}
                    </span>
                    <Thumb
                      character={
                        isReceiver ? offer.sender_char : offer.receiver_char
                      }
                    />
                  </div>
                  <span aria-hidden="true">â‡„</span>
                  <div>
                    <span className="text-meta">
                      {isReceiver ? "You give" : "They give"}
                    </span>
                    <Thumb
                      character={
                        isReceiver ? offer.receiver_char : offer.sender_char
                      }
                    />
                  </div>
                </div>
                {isReceiver && offer.status === "pending" ? (
                  <div className="button-row">
                    <button
                      type="button"
                      className="button"
                      data-respond="accept"
                      data-id={offer.id}
                      disabled={busy === offer.id}
                      onClick={() => void respond(offer.id, "accept")}
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      className="button button--ghost"
                      data-respond="reject"
                      data-id={offer.id}
                      disabled={busy === offer.id}
                      onClick={() => void respond(offer.id, "reject")}
                    >
                      Reject
                    </button>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      ) : (
        <p className="empty-message">
          {tab === "inbox" ? "No incoming offers." : "No sent offers."}
        </p>
      )}
    </section>
  );
}
