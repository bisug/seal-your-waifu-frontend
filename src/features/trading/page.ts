// @ts-nocheck
import {
  apiFetch,
  getErrorMessage,
  invalidateQueries,
} from "../../shared/api/client.ts";
import { refreshUser } from "../../shared/auth/session.ts";
import { html, raw, render } from "../../shared/lib/dom.ts";
import { createResource } from "../../shared/api/resource.ts";
import { tgSelection } from "../../shared/telegram/mini-app.ts";
import { showToast } from "../../shared/ui/feedback.ts";
import { errorState, loadingGrid } from "../../entities/character/ui/cards.ts";
import { sectionHeader } from "../../shared/ui/common.ts";
import {
  FALLBACK_IMAGE,
  getCharacterImageUrl,
} from "../../shared/lib/utils.ts";

function thumb(character, selected, action, id) {
  const src = getCharacterImageUrl(character) || FALLBACK_IMAGE;
  return html`
    <button
      type="button"
      class="trade-thumb ${selected ? "trade-thumb--selected" : ""}"
      ${action ? `data-${action}="${id}"` : ""}
    >
      <img src="${src}" alt="" loading="lazy" />
      <span class="trade-thumb-name">${character.name ?? "Unknown"}</span>
    </button>
  `;
}

export function mountTrading(root, { user }) {
  const offersResource = createResource("/trade/offers");
  let tab = "inbox";
  let targetId = "";
  let targetChars = [];
  let targetSearch = "";
  let myChars = [];
  let mySearch = "";
  let theirPick = null;
  let myPick = null;
  let busy = null;
  let disposed = false;

  const myId = Number(user?.id);
  const inbox = () =>
    (offersResource.getState().data ?? []).filter(
      (offer) => Number(offer.receiver_id) === myId,
    );
  const sent = () =>
    (offersResource.getState().data ?? []).filter(
      (offer) => Number(offer.sender_id) === myId,
    );

  function offerCard(offer, isReceiver) {
    return html`
      <article class="panel trade-offer">
        <div class="group-head">
          <span class="text-meta"
            >${isReceiver ? `From ${offer.sender_name ?? "?"}` : `To ${offer.receiver_name ?? "?"}`}</span
          >
          <span class="chip">${offer.status ?? "pending"}</span>
        </div>
        <div class="trade-swap">
          <div>
            <span class="text-meta"
              >${isReceiver ? "They give" : "You give"}</span
            >
            ${raw(thumb(isReceiver ? offer.sender_char : offer.receiver_char, false))}
          </div>
          <span aria-hidden="true">⇄</span>
          <div>
            <span class="text-meta"
              >${isReceiver ? "You give" : "They give"}</span
            >
            ${raw(thumb(isReceiver ? offer.receiver_char : offer.sender_char, false))}
          </div>
        </div>
        ${
          isReceiver && offer.status === "pending"
            ? html`
                <div class="button-row">
                  <button
                    type="button"
                    class="button"
                    data-respond="accept"
                    data-id="${offer.id}"
                    ${busy === offer.id ? "disabled" : ""}
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    class="button button--ghost"
                    data-respond="reject"
                    data-id="${offer.id}"
                    ${busy === offer.id ? "disabled" : ""}
                  >
                    Reject
                  </button>
                </div>
              `
            : ""
        }
      </article>
    `;
  }

  function filtered(items, query) {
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

  function newTrade() {
    const targets = filtered(targetChars, targetSearch);
    const mine = filtered(myChars, mySearch);
    return html`
      <div class="panel">
        <span class="stat-label">1 · Player's Telegram ID</span>
        <div class="inline-form">
          <input
            type="number"
            min="1"
            value="${targetId}"
            data-field="target-id"
            placeholder="Telegram user ID"
            aria-label="Player Telegram user ID"
          />
          <button
            type="button"
            class="button button--small"
            data-action="load-target"
          >
            ${busy === "load-target" ? "Loading…" : "Load"}
          </button>
        </div>
      </div>
      <section class="trade-picker">
        <h2 class="section-title">2 · Their character</h2>
        <label class="search-field"
          ><span class="visually-hidden">Search their characters</span
          ><input
            type="search"
            value="${targetSearch}"
            data-field="target-search"
            placeholder="Search their collection…"
        /></label>
        <div class="trade-grid">
          ${raw(targets.map((char) => thumb(char, theirPick === String(char.id), "their-pick", String(char.id))).join(""))}
        </div>
      </section>
      <section class="trade-picker">
        <h2 class="section-title">3 · Your character</h2>
        <label class="search-field"
          ><span class="visually-hidden">Search your characters</span
          ><input
            type="search"
            value="${mySearch}"
            data-field="my-search"
            placeholder="Search your collection…"
        /></label>
        <div class="trade-grid">
          ${raw(mine.map((char) => thumb(char, myPick === String(char.id), "my-pick", String(char.id))).join(""))}
        </div>
      </section>
      <button
        type="button"
        class="button button--wide"
        data-action="send"
        ${!theirPick || !myPick || !targetId || busy === "send" ? "disabled" : ""}
      >
        ${busy === "send" ? "Sending…" : "Send trade offer"}
      </button>
    `;
  }

  function draw() {
    if (disposed) return;
    const state = offersResource.getState();
    const list = tab === "inbox" ? inbox() : sent();
    render(
      root,
      html`
        <section class="page-shell page-shell--narrow">
          ${raw(sectionHeader("Trading", "Swap characters with other collectors"))}
          <div
            class="segmented segmented--three"
            role="group"
            aria-label="Trade tabs"
          >
            <button
              type="button"
              data-trade-tab="inbox"
              aria-pressed="${tab === "inbox"}"
            >
              Inbox (${inbox().length})
            </button>
            <button
              type="button"
              data-trade-tab="sent"
              aria-pressed="${tab === "sent"}"
            >
              Sent (${sent().length})
            </button>
            <button
              type="button"
              data-trade-tab="new"
              aria-pressed="${tab === "new"}"
            >
              New trade
            </button>
          </div>
          ${
            tab === "new"
              ? raw(newTrade())
              : state.error && !list.length
                ? raw(errorState(state.error))
                : state.loading && !state.data
                  ? raw(loadingGrid(3))
                  : list.length
                    ? html`<div class="trade-list">
                        ${raw(list.map((offer) => offerCard(offer, tab === "inbox")).join(""))}
                      </div>`
                    : html`<p class="empty-message">
                        ${tab === "inbox" ? "No incoming offers." : "No sent offers."}
                      </p>`
          }
        </section>
      `,
    );
  }

  async function loadTarget() {
    const id = Number(targetId.trim());
    if (!id) return;
    busy = "load-target";
    draw();
    try {
      const data = await apiFetch(`/harem/${id}?limit=50`);
      targetChars = data.items ?? [];
      theirPick = null;
      if (!targetChars.length)
        showToast("This operator has no characters to trade.", "info");
    } catch (error) {
      targetChars = [];
      showToast(getErrorMessage(error), "error");
    } finally {
      busy = null;
      draw();
    }
  }

  async function loadMy() {
    try {
      const data = await apiFetch("/harem?limit=50");
      myChars = data.items ?? [];
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    }
  }

  async function respond(id, action) {
    busy = id;
    draw();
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
      await offersResource.refresh(true);
    } catch (error) {
      showToast(getErrorMessage(error), "error");
      await offersResource.refresh(true).catch(() => {});
    } finally {
      busy = null;
      draw();
    }
  }

  async function send() {
    const receiver = Number(targetId.trim());
    if (!receiver || !myPick || !theirPick) return;
    busy = "send";
    draw();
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
      tab = "sent";
      theirPick = null;
      myPick = null;
      await offersResource.refresh(true);
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      busy = null;
      draw();
    }
  }

  const onClick = (event) => {
    const tabButton = event.target.closest("[data-trade-tab]");
    if (tabButton) {
      tgSelection();
      tab = tabButton.dataset.tradeTab;
      draw();
      if (tab === "new" && !myChars.length) void loadMy().then(draw);
      return;
    }
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "load-target") {
      void loadTarget();
      return;
    }
    if (action === "send") {
      void send();
      return;
    }
    const respondButton = event.target.closest("[data-respond]");
    if (respondButton) {
      void respond(respondButton.dataset.id, respondButton.dataset.respond);
      return;
    }
    const their = event.target.closest("[data-their-pick]");
    if (their) {
      tgSelection();
      theirPick = their.dataset.theirPick;
      draw();
      return;
    }
    const mine = event.target.closest("[data-my-pick]");
    if (mine) {
      tgSelection();
      myPick = mine.dataset.myPick;
      draw();
    }
  };

  const onInput = (event) => {
    const field = event.target.dataset.field;
    if (field === "target-id") targetId = event.target.value;
    else if (field === "target-search") targetSearch = event.target.value;
    else if (field === "my-search") mySearch = event.target.value;
    else return;
    if (field === "target-search" || field === "my-search") {
      const section = event.target.closest(".trade-picker");
      const grid = section?.querySelector(".trade-grid");
      if (grid) {
        const items =
          field === "target-search"
            ? filtered(targetChars, targetSearch)
            : filtered(myChars, mySearch);
        const picked = field === "target-search" ? theirPick : myPick;
        const kind = field === "target-search" ? "their-pick" : "my-pick";
        render(
          grid,
          html`${raw(items.map((char) => thumb(char, picked === String(char.id), kind, String(char.id))).join(""))}`,
        );
      }
    }
  };

  root.addEventListener("click", onClick);
  root.addEventListener("input", onInput);
  const off = offersResource.subscribe(draw);
  void offersResource.refresh().catch(() => {});
  draw();

  return {
    unmount() {
      disposed = true;
      off();
      offersResource.destroy();
      root.removeEventListener("click", onClick);
      root.removeEventListener("input", onInput);
    },
  };
}
