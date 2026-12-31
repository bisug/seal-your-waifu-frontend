import { useRef, useState, type DragEvent } from "react";

function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );
  const v = bytes / 1024 ** i;
  return `${v.toFixed(v >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}

function UploadIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 16V4m0 0 4 4m-4-4-4 4" />
      <path d="M4 20h16" />
    </svg>
  );
}
function CloseIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

export function FileUpload({
  accept,
  maxSizeBytes,
  fileName,
  fileSize,
  disabled = false,
  title = "Drop file here",
  description = "or click to browse",
  onFile,
  onClear,
  className = "",
}: {
  accept?: string;
  maxSizeBytes?: number;
  fileName?: string | null;
  fileSize?: number | null;
  disabled?: boolean;
  title?: string;
  description?: string;
  onFile: (file: File) => void;
  onClear?: () => void;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function pick(file: File | undefined) {
    if (!file || disabled) return;
    onFile(file);
  }
  function onDragOver(e: DragEvent) {
    e.preventDefault();
    if (!disabled) setDragging(true);
  }
  function onDragLeave(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
  }
  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    pick(e.dataTransfer.files?.[0]);
  }

  return (
    <div
      className={`ui-file-upload ${dragging ? "is-dragging" : ""} ${fileName ? "has-file" : ""} ${className}`.trim()}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="ui-file-upload-input"
        disabled={disabled}
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div
        className="ui-file-upload-drop"
        onDragOver={onDragOver}
        onDragEnter={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !disabled) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label={title}
        aria-disabled={disabled || undefined}
      >
        <span className="ui-file-upload-icon" aria-hidden="true">
          <UploadIcon />
        </span>
        <span className="ui-file-upload-copy">
          <span className="ui-file-upload-title">{fileName || title}</span>
          <span className="ui-file-upload-desc">
            {fileName
              ? `${formatBytes(fileSize ?? 0)}${maxSizeBytes ? ` / max ${formatBytes(maxSizeBytes)}` : ""}`
              : `${description}${maxSizeBytes ? ` (max ${formatBytes(maxSizeBytes)})` : ""}`}
          </span>
        </span>
        <span className="ui-file-upload-pill">
          {fileName ? "Change" : "Browse"}
        </span>
      </div>
      {fileName && onClear ? (
        <button
          type="button"
          className="ui-file-upload-clear icon-button"
          aria-label="Remove file"
          onClick={onClear}
        >
          <CloseIcon />
        </button>
      ) : null}
    </div>
  );
}
