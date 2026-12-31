// @ts-nocheck
const ESCAPES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

export function html(strings, ...values) {
  const markup = strings.reduce((result, part, index) => {
    if (index === 0) return part;
    const value = values[index - 1];
    return (
      result +
      (value instanceof RawHtml ? value.value : escapeHtml(value)) +
      part
    );
  }, "");
  return new RawHtml(markup);
}

class RawHtml {
  constructor(value) {
    this.value = value instanceof RawHtml ? value.value : value;
  }

  toString() {
    return this.value;
  }
}

export function raw(value) {
  return value instanceof RawHtml ? value : new RawHtml(value);
}

function template(markup) {
  const element = globalThis.document.createElement("template");
  element.innerHTML = markup instanceof RawHtml ? markup.value : markup;
  return element.content;
}

export function captureFocus(container) {
  const active = globalThis.document?.activeElement;
  if (!active || !container?.contains?.(active) || !active.dataset?.field)
    return null;
  let start = null;
  let end = null;
  try {
    if (typeof active.selectionStart === "number") {
      start = active.selectionStart;
      end = active.selectionEnd;
    }
  } catch {
    /* ignore */
  }
  return { field: active.dataset.field, start, end };
}

export function restoreFocus(container, snapshot) {
  if (!snapshot || !container?.querySelectorAll) return;
  for (const element of container.querySelectorAll("[data-field]")) {
    if (element.dataset?.field !== snapshot.field) continue;
    element.focus?.({ preventScroll: true });
    if (snapshot.start !== null) {
      try {
        element.setSelectionRange(snapshot.start, snapshot.end);
      } catch {
        /* ignore */
      }
    }
    return;
  }
}

export function render(container, markup) {
  const focus = captureFocus(container);
  container.replaceChildren(template(markup));
  restoreFocus(container, focus);
}
