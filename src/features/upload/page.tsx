import { useEffect, useState } from "react";
import { apiFetch, getErrorMessage } from "../../shared/api/client.ts";
import { refreshUser } from "../../shared/auth/session.ts";
import { tgSelection } from "../../shared/telegram/mini-app.ts";
import { showToast } from "../../shared/ui/feedback.ts";
import { SectionHeader } from "../../shared/ui/common.tsx";
import { FileUpload } from "../../shared/ui/file-upload.tsx";

const initial = { name: "", anime: "" };

function isVideo(src: string) {
  return /\.(mp4|webm)(\?|#|$)/i.test(src);
}

export function UploadPage({ context: _context }: { context?: any }) {
  const [options, setOptions] = useState<any>(null);
  const [source, setSource] = useState<"file" | "url">("file");
  const [character, setCharacter] = useState({ ...initial });
  const [mediaUrl, setMediaUrl] = useState("");
  const [mediaData, setMediaData] = useState<string | null>(null);
  const [filename, setFilename] = useState<string | null>(null);
  const [fileSize, setFileSize] = useState<number | null>(null);
  const [rights, setRights] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [malQuery, setMalQuery] = useState("");
  const [malAnimeResults, setMalAnimeResults] = useState<any[]>([]);
  const [malAnime, setMalAnime] = useState<any>(null);
  const [malCharacters, setMalCharacters] = useState<any[]>([]);
  const [malBusy, setMalBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    apiFetch("/admin/upload/options")
      .then((data) => {
        if (alive) setOptions(data);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const src =
    source === "file"
      ? mediaData || ""
      : /^https:/i.test(mediaUrl.trim())
        ? mediaUrl.trim()
        : "";
  const maxMb = options?.max_size_mb ?? 10;

  async function submit(event: React.FormEvent) {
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
    setSubmitting(true);
    tgSelection();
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
      setMediaData(null);
      setFilename(null);
      setFileSize(null);
      setMediaUrl("");
      setCharacter({ ...initial });
      setRights(false);
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      setSubmitting(false);
    }
  }

  async function searchMal() {
    const query = malQuery.trim();
    if (!query || malBusy) return;
    setMalBusy(true);
    try {
      const data: any = await apiFetch(
        `/admin/upload/mal/anime?q=${encodeURIComponent(query)}`,
        { timeoutMs: 15_000 },
      );
      setMalAnimeResults(Array.isArray(data?.items) ? data.items : []);
      setMalAnime(null);
      setMalCharacters([]);
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      setMalBusy(false);
    }
  }

  async function loadMalCharacters(anime: any) {
    if (malBusy) return;
    setMalBusy(true);
    setMalAnime(anime);
    setMalCharacters([]);
    try {
      const data: any = await apiFetch(
        `/admin/upload/mal/anime/${Number(anime.id)}/characters`,
        { timeoutMs: 15_000 },
      );
      setMalCharacters(Array.isArray(data?.items) ? data.items : []);
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      setMalBusy(false);
    }
  }

  function onFileChange(file: File | undefined) {
    if (!file) return;
    const maxBytes = (options?.max_size_mb ?? 10) * 1024 * 1024;
    if (file.size > maxBytes) {
      showToast(
        `File too large (Max ${options?.max_size_mb ?? 10}MB)`,
        "error",
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setMediaData(String(reader.result || ""));
      setFilename(file.name);
      setFileSize(file.size);
    };
    reader.readAsDataURL(file);
  }

  return (
    <section className="page-shell page-shell--narrow">
      <SectionHeader
        title="Upload"
        description="Add new characters to the game"
      />
      <form data-form="upload" onSubmit={(e) => void submit(e)}>
        <section className="panel">
          <h2 className="section-title">Media</h2>
          <div className="segmented" role="group" aria-label="Media source">
            <button
              type="button"
              data-source="file"
              aria-pressed={source === "file"}
              onClick={() => {
                tgSelection();
                setSource("file");
                setMediaData(null);
                setFilename(null);
                setFileSize(null);
                setMediaUrl("");
              }}
            >
              File
            </button>
            <button
              type="button"
              data-source="url"
              aria-pressed={source === "url"}
              onClick={() => {
                tgSelection();
                setSource("url");
                setMediaData(null);
                setFilename(null);
                setFileSize(null);
                setMediaUrl("");
              }}
            >
              URL
            </button>
          </div>
          {source === "file" ? (
            <FileUpload
              accept="image/*,video/mp4,video/webm"
              maxSizeBytes={maxMb * 1024 * 1024}
              fileName={filename}
              fileSize={fileSize}
              title="Drop character media here"
              description="Image, MP4 or WebM"
              onFile={(file) => onFileChange(file)}
              onClear={() => {
                setMediaData(null);
                setFilename(null);
                setFileSize(null);
              }}
            />
          ) : (
            <label className="form-field">
              <span>Remote URL</span>
              <input
                type="url"
                data-field="url"
                value={mediaUrl}
                placeholder="https://..."
                onChange={(e) => setMediaUrl(e.target.value)}
              />
            </label>
          )}
          {src ? (
            <div className="upload-preview">
              {isVideo(src) ? (
                <video src={src} controls></video>
              ) : (
                <img src={src} alt="Preview" />
              )}
            </div>
          ) : null}
        </section>

        <section className="panel">
          <h2 className="section-title">Find on MyAnimeList</h2>
          <div className="inline-form">
            <input
              data-field="mal-query"
              value={malQuery}
              placeholder="Search anime title..."
              onChange={(e) => setMalQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void searchMal();
                }
              }}
            />
            <button
              type="button"
              className="button button--small"
              data-action="mal-search"
              disabled={malBusy}
              onClick={() => {
                tgSelection();
                void searchMal();
              }}
            >
              {malBusy ? "Loading..." : "Search"}
            </button>
          </div>
          {malAnimeResults.length ? (
            <div className="filter-row">
              {malAnimeResults.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className={`button button--small ${malAnime?.id === item.id ? "button--ghost" : ""}`}
                  data-mal-anime={item.id}
                  onClick={() => {
                    tgSelection();
                    void loadMalCharacters(item);
                  }}
                >
                  {item.title}
                  {item.year ? ` (${item.year})` : ""}
                </button>
              ))}
            </div>
          ) : null}
          {malAnime ? (
            <>
              <p className="text-meta">
                Characters in {malAnime.title}. Pick one to fill the details.
              </p>
              <div className="filter-row">
                {malCharacters.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    className="button button--small"
                    data-mal-character={item.id}
                    onClick={() => {
                      tgSelection();
                      setCharacter((c) => ({
                        ...c,
                        name: String(item.name ?? "").slice(0, 120),
                        anime: String(malAnime.title ?? "").slice(0, 120),
                      }));
                      if (item.image_url) {
                        setSource("url");
                        setMediaUrl(item.image_url);
                      }
                    }}
                  >
                    {item.name}
                    {item.role ? ` ? ${item.role}` : ""}
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </section>

        <section className="panel">
          <h2 className="section-title">Character details</h2>
          <div className="form-grid">
            <label className="form-field">
              <span>Name</span>
              <input
                data-field="name"
                value={character.name}
                required
                placeholder="Character name..."
                onChange={(e) =>
                  setCharacter((c) => ({ ...c, name: e.target.value }))
                }
              />
            </label>
            <label className="form-field">
              <span>Source</span>
              <input
                data-field="anime"
                value={character.anime}
                required
                placeholder="Origin anime or franchise..."
                onChange={(e) =>
                  setCharacter((c) => ({ ...c, anime: e.target.value }))
                }
              />
            </label>
          </div>
        </section>

        <label className="consent">
          <input
            type="checkbox"
            data-field="rights"
            checked={rights}
            onChange={(e) => setRights(e.target.checked)}
          />
          <span>
            I confirm I have the right to share this media, and it follows the
            content rules: no adult or NSFW content, and no content meant to
            harass or defame.
          </span>
        </label>
        <button
          type="submit"
          className="button button--wide"
          disabled={submitting || !rights}
        >
          {submitting ? "Uploading..." : "Submit character"}
        </button>
      </form>
    </section>
  );
}
