// @ts-nocheck
import { apiFetch, getErrorMessage } from "../../shared/api/client.ts";
import { refreshUser } from "../../shared/auth/session.ts";
import { html, raw, render } from "../../shared/lib/dom.ts";
import { tgSelection } from "../../shared/telegram/mini-app.ts";
import { showToast } from "../../shared/ui/feedback.ts";
import { sectionHeader } from "../../shared/ui/common.ts";

const initial = { name: "", anime: "" };

function isVideo(src) {
  return /\.(mp4|webm)(\?|#|$)/i.test(src);
}

export function mountUpload(root) {
  let options = null;
  let source = "file";
  let character = { ...initial };
  let mediaUrl = "";
  let mediaData = null;
  let filename = null;
  let rights = false;
  let submitting = false;
  let disposed = false;
  let malQuery = "";
  let malAnimeResults = [];
  let malAnime = null;
  let malCharacters = [];
  let malBusy = false;

  function previewSrc() {
    if (source === "file") return mediaData || "";
    const url = mediaUrl.trim();
    return /^https:/i.test(url) ? url : "";
  }

  function draw() {
    if (disposed) return;
    const src = previewSrc();
    const maxMb = options?.max_size_mb ?? 10;

    render(
      root,
      html`
        <section class="page-shell page-shell--narrow">
          ${raw(sectionHeader("Upload", "Add new characters to the game"))}
          <form data-form="upload">
            <section class="panel">
              <h2 class="section-title">Media</h2>
              <div class="segmented" role="group" aria-label="Media source">
                <button
                  type="button"
                  data-source="file"
                  aria-pressed="${source === "file"}"
                >
                  File
                </button>
                <button
                  type="button"
                  data-source="url"
                  aria-pressed="${source === "url"}"
                >
                  URL
                </button>
              </div>
              ${
                source === "file"
                  ? html`
                      <label class="dropzone">
                        <input
                          type="file"
                          accept="image/*,video/mp4,video/webm"
                          data-field="file"
                        />
                        <span
                          >${filename || `Select file (Max ${maxMb}MB)`}</span
                        >
                      </label>
                    `
                  : html`
                      <label class="form-field">
                        <span>Remote URL</span>
                        <input
                          type="url"
                          data-field="url"
                          value="${mediaUrl}"
                          placeholder="https://…"
                        />
                      </label>
                    `
              }
              ${
                src
                  ? html`
                      <div class="upload-preview">
                        ${isVideo(src) ? html`<video src="${src}" controls></video>` : html`<img src="${src}" alt="Preview" />`}
                      </div>
                    `
                  : ""
              }
            </section>

            <section class="panel">
              <h2 class="section-title">Find on MyAnimeList</h2>
              <div class="inline-form">
                <input
                  data-field="mal-query"
                  value="${malQuery}"
                  placeholder="Search anime title…"
                />
                <button
                  type="button"
                  class="button button--small"
                  data-action="mal-search"
                  ${malBusy ? "disabled" : ""}
                >
                  ${malBusy ? "Loading…" : "Search"}
                </button>
              </div>
              ${
                malAnimeResults.length
                  ? html`<div class="filter-row">
                      ${raw(malAnimeResults.map((item) => html`<button type="button" class="button button--small ${malAnime?.id === item.id ? "button--ghost" : ""}" data-mal-anime="${item.id}">${item.title}${item.year ? ` (${item.year})` : ""}</button>`).join(""))}
                    </div>`
                  : ""
              }
              ${
                malAnime
                  ? html`
                      <p class="text-meta">
                        Characters in ${malAnime.title}. Pick one to fill the
                        details.
                      </p>
                      <div class="filter-row">
                        ${raw(malCharacters.map((item) => html`<button type="button" class="button button--small" data-mal-character="${item.id}">${item.name}${item.role ? ` · ${item.role}` : ""}</button>`).join(""))}
                      </div>
                    `
                  : ""
              }
            </section>

            <section class="panel">
              <h2 class="section-title">Character details</h2>
              <div class="form-grid">
                <label class="form-field"
                  ><span>Name</span
                  ><input
                    data-field="name"
                    value="${character.name}"
                    required
                    placeholder="Character name…"
                /></label>
                <label class="form-field"
                  ><span>Source</span
                  ><input
                    data-field="anime"
                    value="${character.anime}"
                    required
                    placeholder="Origin anime or franchise…"
                /></label>
              </div>
            </section>

            <label class="consent">
              <input
                type="checkbox"
                data-field="rights"
                ${rights ? "checked" : ""}
              />
              <span
                >I confirm I have the right to share this media, and it follows
                the content rules: no adult or NSFW content, and no content
                meant to harass or defame.</span
              >
            </label>
            <button
              type="submit"
              class="button button--wide"
              ${submitting || !rights ? "disabled" : ""}
            >
              ${submitting ? "Uploading…" : "Submit character"}
            </button>
          </form>
        </section>
      `,
    );
  }

  async function submit(event) {
    event.preventDefault();
    if (submitting || !rights) return;
    if (!character.name.trim() || !character.anime.trim()) {
      showToast("Enter a name and source.", "error");
      return;
    }
    if (source === "url" && !mediaUrl.trim()) {
      showToast("Enter a media URL", "error");
      return;
    }
    if (source === "file" && !mediaData) {
      showToast("Choose a file", "error");
      return;
    }
    submitting = true;
    tgSelection();
    draw();
    try {
      const payload = {
        ...(source === "url"
          ? { media_url: mediaUrl.trim() }
          : { media_data: mediaData, filename }),
        name: character.name.trim(),
        anime: character.anime.trim(),
        rights_confirmed: rights,
      };
      await apiFetch("/admin/upload/character", {
        method: "POST",
        body: JSON.stringify(payload),
        timeoutMs: 90_000,
      });
      showToast("Upload successful.", "success");
      await refreshUser().catch(() => {});
      mediaData = null;
      filename = null;
      mediaUrl = "";
      character = { ...initial };
      rights = false;
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      submitting = false;
      draw();
    }
  }

  async function searchMal() {
    const query = malQuery.trim();
    if (!query || malBusy) return;
    malBusy = true;
    draw();
    try {
      const data = await apiFetch(
        `/admin/upload/mal/anime?q=${encodeURIComponent(query)}`,
        { timeoutMs: 15_000 },
      );
      malAnimeResults = Array.isArray(data?.items) ? data.items : [];
      malAnime = null;
      malCharacters = [];
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      malBusy = false;
      draw();
    }
  }

  async function loadMalCharacters(anime) {
    if (malBusy) return;
    malBusy = true;
    malAnime = anime;
    malCharacters = [];
    draw();
    try {
      const data = await apiFetch(
        `/admin/upload/mal/anime/${Number(anime.id)}/characters`,
        { timeoutMs: 15_000 },
      );
      malCharacters = Array.isArray(data?.items) ? data.items : [];
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      malBusy = false;
      draw();
    }
  }

  const onSubmit = (event) => {
    if (event.target.matches('[data-form="upload"]')) void submit(event);
  };
  const onClick = (event) => {
    const sourceButton = event.target.closest("[data-source]");
    if (sourceButton) {
      tgSelection();
      source = sourceButton.dataset.source;
      mediaData = null;
      filename = null;
      mediaUrl = "";
      draw();
      return;
    }
    if (event.target.closest('[data-action="mal-search"]')) {
      tgSelection();
      void searchMal();
      return;
    }
    const animeButton = event.target.closest("[data-mal-anime]");
    if (animeButton) {
      tgSelection();
      const anime = malAnimeResults.find(
        (item) => String(item.id) === animeButton.dataset.malAnime,
      );
      if (anime) void loadMalCharacters(anime);
      return;
    }
    const characterButton = event.target.closest("[data-mal-character]");
    if (characterButton && malAnime) {
      tgSelection();
      const picked = malCharacters.find(
        (item) => String(item.id) === characterButton.dataset.malCharacter,
      );
      if (!picked) return;
      character.name = String(picked.name ?? "").slice(0, 120);
      character.anime = String(malAnime.title ?? "").slice(0, 120);
      if (picked.image_url) {
        source = "url";
        mediaUrl = picked.image_url;
      }
      draw();
    }
  };
  const onInput = (event) => {
    const field = event.target.dataset.field;
    if (field === "name") character.name = event.target.value;
    else if (field === "anime") character.anime = event.target.value;
    else if (field === "mal-query") malQuery = event.target.value;
    else if (field === "url") {
      mediaUrl = event.target.value;
      const preview = root.querySelector(".upload-preview");
      if (preview) {
        const src = previewSrc();
        render(
          preview,
          src
            ? isVideo(src)
              ? html`<video src="${src}" controls></video>`
              : html`<img src="${src}" alt="Preview" />`
            : html``,
        );
      }
    } else if (field === "rights") {
      rights = event.target.checked;
      const button = root.querySelector('[type="submit"]');
      if (button) button.disabled = !rights || submitting;
    }
  };
  const onKeyDown = (event) => {
    if (event.key === "Enter" && event.target.dataset.field === "mal-query") {
      event.preventDefault();
      void searchMal();
    }
  };
  const onChange = (event) => {
    if (event.target.dataset.field !== "file") return;
    const file = event.target.files?.[0];
    if (!file) return;
    const maxBytes = (options?.max_size_mb ?? 10) * 1024 * 1024;
    if (file.size > maxBytes) {
      showToast(
        `File too large (Max ${options?.max_size_mb ?? 10}MB)`,
        "error",
      );
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      mediaData = String(reader.result || "");
      filename = file.name;
      draw();
    };
    reader.readAsDataURL(file);
  };

  root.addEventListener("submit", onSubmit);
  root.addEventListener("click", onClick);
  root.addEventListener("input", onInput);
  root.addEventListener("keydown", onKeyDown);
  root.addEventListener("change", onChange);
  draw();

  apiFetch("/admin/upload/options")
    .then((data) => {
      if (disposed) return;
      options = data;
      draw();
    })
    .catch(() => {});

  return {
    unmount() {
      disposed = true;
      root.removeEventListener("submit", onSubmit);
      root.removeEventListener("click", onClick);
      root.removeEventListener("input", onInput);
      root.removeEventListener("keydown", onKeyDown);
      root.removeEventListener("change", onChange);
    },
  };
}
