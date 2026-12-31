import { useState } from "react";
import { useResource } from "../../shared/api/use-resource.ts";
import { tgSelection } from "../../shared/telegram/mini-app.ts";
import { ErrorState } from "../../entities/character/ui/cards.tsx";
import { SectionHeader, StatTile } from "../../shared/ui/common.tsx";
import { formatNumber } from "../../shared/lib/utils.ts";

function formatDate(value: any) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date
    .toLocaleDateString(undefined, { month: "short", day: "numeric" })
    .toUpperCase();
}

export function StaffPage() {
  const { data, error, refresh } = useResource<any>(
    "/admin/sudos/contributions",
  );
  const [openId, setOpenId] = useState<number | null>(null);
  const staff = [...(data?.staff ?? [])].sort(
    (a: any, b: any) =>
      (b.contributions?.total_uploads ?? 0) -
        (a.contributions?.total_uploads ?? 0) ||
      String(a.display_name).localeCompare(String(b.display_name)),
  );

  return (
    <section className="page-shell">
      <SectionHeader
        kicker="Team"
        title="Staff"
        description="Curators and contributors."
      />
      <div className="stat-grid">
        <StatTile
          label="Staff"
          value={formatNumber(data?.summary?.total_staff ?? 0)}
        />
        <StatTile
          label="Uploads"
          value={formatNumber(data?.summary?.total_uploads ?? 0)}
        />
        <StatTile
          label="Characters"
          value={formatNumber(data?.summary?.character_uploads ?? 0)}
        />
      </div>
      <h2 className="section-title">Team members</h2>
      {error && !data ? (
        <ErrorState message={error} onRetry={() => void refresh(true)} />
      ) : !data ? (
        <p className="empty-message">Loading staff...</p>
      ) : staff.length ? (
        <div className="staff-list">
          {staff.map((member: any) => {
            const open = openId === member.id;
            const uploads = [...(member.uploads?.characters ?? [])].sort(
              (a: any, b: any) =>
                new Date(b.uploaded_at ?? 0).getTime() -
                new Date(a.uploaded_at ?? 0).getTime(),
            );
            return (
              <article className="panel staff-member" key={member.id}>
                <button
                  type="button"
                  className="staff-head"
                  aria-expanded={open}
                  onClick={() => {
                    tgSelection();
                    setOpenId(open ? null : member.id);
                  }}
                >
                  <span className="avatar">
                    {(member.display_name ?? "?").slice(0, 1).toUpperCase()}
                  </span>
                  <span className="staff-identity">
                    <strong>
                      {member.display_name ?? "Member"}{" "}
                      <span className="chip">{member.role_tag ?? ""}</span>
                    </strong>
                    <small className="text-meta">
                      {[
                        member.username ? `@${member.username}` : "",
                        `ID_${member.id}`,
                      ]
                        .filter(Boolean)
                        .join(" • ")}
                    </small>
                  </span>
                  <strong className="font-mono">
                    {formatNumber(member.contributions?.total_uploads ?? 0)}
                  </strong>
                  <span aria-hidden="true">{open ? "▾" : "▸"}</span>
                </button>
                {open ? (
                  <div className="staff-details">
                    <div className="stat-grid">
                      <StatTile
                        label="Characters"
                        value={formatNumber(
                          member.contributions?.character_uploads ?? 0,
                        )}
                      />
                      <StatTile
                        label="Coins"
                        value={formatNumber(member.stats?.balance ?? 0)}
                      />
                    </div>
                    <h3 className="section-title">Recent activity</h3>
                    {uploads.length ? (
                      <ul className="simple-list">
                        {uploads.map((item: any, i: number) => (
                          <li key={String(item.id ?? i)}>
                            <span>
                              <strong>{item.name ?? "Character"}</strong>
                              <br />
                              <small className="text-meta">
                                {[item.subtitle, item.id ? `ID_${item.id}` : ""]
                                  .filter(Boolean)
                                  .join(" • ")}
                              </small>
                            </span>
                            <span className="text-meta">
                              {formatDate(item.uploaded_at)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="empty-message">No contribution records</p>
                    )}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      ) : (
        <p className="empty-message">No staff on duty.</p>
      )}
    </section>
  );
}
