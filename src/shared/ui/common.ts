// @ts-nocheck
import { html } from "../lib/dom.ts";

export function progressBar(
  current,
  total,
  { label = "", showValue = true } = {},
) {
  const value =
    Number(total) > 0
      ? Math.min(100, Math.round((Number(current) / Number(total)) * 100))
      : 0;
  return html`
    <div class="progress ${label ? "progress--labelled" : ""}">
      ${label ? html`<div class="progress-head"><span>${label}</span>${showValue ? html`<span class="font-mono">${current} / ${total}</span>` : ""}</div>` : ""}
      <div
        class="progress-track"
        role="progressbar"
        aria-label="${label || "Progress"}"
        aria-valuenow="${value}"
        aria-valuemin="0"
        aria-valuemax="100"
      >
        <span style="inline-size: ${value}%"></span>
      </div>
    </div>
  `;
}

export function sectionHeader(title, description = "") {
  return html`
    <header class="page-header">
      <div>
        <h1 class="page-title">${title}</h1>
        ${description ? html`<p class="page-description">${description}</p>` : ""}
      </div>
    </header>
  `;
}

export function statTile(label, value, feature = false) {
  return html`<div class="stat-row${feature ? " stat-row--feature" : ""}">
    <span class="stat-label">${label}</span
    ><strong class="stat-value font-mono">${value}</strong>
  </div>`;
}
