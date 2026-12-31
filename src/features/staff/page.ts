// @ts-nocheck
import { html, raw, render } from "../../shared/lib/dom.ts";
import { createResource } from "../../shared/api/resource.ts";
import { tgSelection } from "../../shared/telegram/mini-app.ts";
import { errorState } from "../../entities/character/ui/cards.ts";
import { sectionHeader, statTile } from "../../shared/ui/common.ts";
import { formatNumber } from "../../shared/lib/utils.ts";

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date
    .toLocaleDateString(undefined, { month: "short", day: "numeric" })
    .toUpperCase();
}

export function mountStaff(root) {
  const resource = createResource("/admin/sudos/contributions");
  let openId = null;
  let disposed = false;

  function memberPanel(member) {
    const open = openId === member.id;
    const uploads = [...(member.uploads?.characters ?? [])].sort(
      (a, b) =>
        new Date(b.uploaded_at ?? 0).getTime() -
        new Date(a.uploaded_at ?? 0).getTime(),
    );
    return html`
      <article class="panel staff-member">
        <button
          type="button"
          class="staff-head"
          data-member="${member.id}"
          aria-expanded="${open}"
        >
          <span class="avatar"
            >${(member.display_name ?? "?").slice(0, 1).toUpperCase()}</span
          >
          <span class="staff-identity">
            <strong
              >${member.display_name ?? "Member"}
              <span class="chip">${member.role_tag ?? ""}</span></strong
            >
            <small class="text-meta"
              >${[member.username ? `@${member.username}` : "", `ID_${member.id}`].filter(Boolean).join(" • ")}</small
            >
          </span>
          <strong class="font-mono"
            >${formatNumber(member.contributions?.total_uploads ?? 0)}</strong
          >
          <span aria-hidden="true">${open ? "▴" : "▾"}</span>
        </button>
        ${
          open
            ? html`
                <div class="staff-details">
                  <div class="stat-grid">
                    ${raw(statTile("Characters", formatNumber(member.contributions?.character_uploads ?? 0)))}
                    ${raw(statTile("Coins", formatNumber(member.stats?.balance ?? 0)))}
                  </div>
                  <h3 class="section-title">Recent activity</h3>
                  ${
                    uploads.length
                      ? html`<ul class="simple-list">
                          ${raw(
                            uploads
                              .map(
                                (item) =>
                                  html`<li>
                                    <span
                                      ><strong
                                        >${item.name ?? "Character"}</strong
                                      ><br /><small class="text-meta"
                                        >${[item.subtitle, item.id ? `ID_${item.id}` : ""].filter(Boolean).join(" • ")}</small
                                      ></span
                                    >
                                    <span class="text-meta"
                                      >${formatDate(item.uploaded_at)}</span
                                    >
                                  </li>`,
                              )
                              .join(""),
                          )}
                        </ul>`
                      : html`<p class="empty-message">
                          No contribution records
                        </p>`
                  }
                </div>
              `
            : ""
        }
      </article>
    `;
  }

  function draw() {
    if (disposed) return;
    const state = resource.getState();
    const data = state.data ?? {};
    const staff = [...(data.staff ?? [])].sort(
      (a, b) =>
        (b.contributions?.total_uploads ?? 0) -
          (a.contributions?.total_uploads ?? 0) ||
        String(a.display_name).localeCompare(String(b.display_name)),
    );

    render(
      root,
      html`
        <section class="page-shell">
          ${raw(sectionHeader("Staff", "Curators and contributors"))}
          <div class="stat-grid">
            ${raw(statTile("Staff", formatNumber(data.summary?.total_staff ?? 0)))}
            ${raw(statTile("Uploads", formatNumber(data.summary?.total_uploads ?? 0)))}
            ${raw(statTile("Characters", formatNumber(data.summary?.character_uploads ?? 0)))}
          </div>
          <h2 class="section-title">Team members</h2>
          ${
            state.error && !state.data
              ? raw(errorState(state.error))
              : staff.length
                ? html`<div class="staff-list">
                    ${raw(staff.map(memberPanel).join(""))}
                  </div>`
                : html`<p class="empty-message">No staff on duty.</p>`
          }
        </section>
      `,
    );
  }

  const onClick = (event) => {
    const member = event.target.closest("[data-member]");
    if (!member) return;
    tgSelection();
    const id = Number(member.dataset.member);
    openId = openId === id ? null : id;
    draw();
  };

  root.addEventListener("click", onClick);
  const off = resource.subscribe(draw);
  void resource.refresh().catch(() => {});
  draw();

  return {
    unmount() {
      disposed = true;
      off();
      resource.destroy();
      root.removeEventListener("click", onClick);
    },
  };
}
