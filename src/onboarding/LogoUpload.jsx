import { useEffect, useRef, useState } from "react";
import { Upload, Check } from "lucide-react";
import CafeLogo from "./CafeLogo.jsx";
import { uploadMessages } from "./experienceState.js";
export default function LogoUpload({ draft, state, store, logo }) {
  return <LogoUploadView draft={draft} logo={logo} upload={state.upload}
    hasLogo={!!state.draft?.logoAssetId} onUpload={store.upload}
    onRemove={() => store.remove()} onRetry={() => store.retryUpload()}
    onReload={() => store.refresh().then(() => store.retryLogo())} />;
}

// Presentation only. Each controller supplies its own persistence capabilities.
export function LogoUploadView({ draft, logo = {status: 'empty'}, upload,
  hasLogo, onUpload, onRemove, onRetry, onReload, disabled = false, hint, errorMessage }) {
  const input = useRef(null),
    feedback = useRef(null),
    [dragging, setDragging] = useState(false);
  const working = ["uploading", "processing", "selection"].includes(
    upload.phase,
  );
  const blocked = working || disabled;
  useEffect(() => {
    if (upload.phase === "error")
      feedback.current?.focus({ preventScroll: true });
  }, [upload.phase, upload.error]);
  const text =
    upload.phase === "uploading"
      ? "Uploading…"
      : upload.phase === "processing"
        ? "Preparing your logo…"
        : upload.phase === "selection"
          ? "Saving your logo…"
          : logo.status === "ready"
            ? "Logo ready"
            : logo.status === "loading"
              ? "Preparing your logo preview…"
              : "Add your business logo before your PocketStamp goes live.";
  return (
    <section
      className={`ob-logo-section${dragging ? " is-dragging" : ""}`}
      aria-labelledby="ob-logo-title"
      onDragOver={(e) => {
        e.preventDefault();
        if (!blocked) setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (!blocked && e.dataTransfer.files.length)
          void onUpload(e.dataTransfer.files[0]);
      }}
    >
      <CafeLogo draft={draft} logo={logo} className="ob-upload-logo" />
      <div className="ob-logo-copy">
        <h2 id="ob-logo-title">Add your logo</h2>
        <p>
          We’ll use this across your Wallet card, Join Page and business poster.
        </p>
        <p
          className={`ob-logo-status${logo.status === "ready" ? " is-ready" : ""}`}
          role="status"
        >
          {logo.status === "ready" && !working && (
            <Check size={14} aria-hidden="true" />
          )}
          {text}
        </p>
        {working && (
          <progress
            aria-label="Logo upload progress"
            max="100"
            value={
              upload.phase === "uploading" && upload.progress !== null
                ? upload.progress
                : undefined
            }
          />
        )}
      </div>
      <div className="ob-logo-actions">
        <input
          ref={input}
          type="file"
          id="ob-logo-file"
          className="ob-visually-hidden"
          accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
          aria-label="Choose business logo"
          disabled={blocked}
          tabIndex={-1}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void onUpload(file);
          }}
        />
        <button
          type="button"
          className="ob-button ob-upload-button"
          disabled={blocked}
          onClick={() => input.current?.click()}
        >
          <Upload size={16} aria-hidden="true" />
          {hasLogo ? "Replace logo" : "Choose logo"}
        </button>
        {hasLogo && onRemove && (
          <button
            type="button"
            className="ob-text-button"
            disabled={blocked}
            onClick={onRemove}
          >
            Remove logo
          </button>
        )}
        <small>{hint || "Choose a file or drop it here"}</small>
      </div>
      {(upload.error || errorMessage) && (
        <div
          ref={feedback}
          className="ob-logo-error"
          role="alert"
          tabIndex={-1}
        >
          <p>{errorMessage || uploadMessages[upload.error] || uploadMessages.unavailable}</p>
          {onRetry && ![
            "unsupported_media_type",
            "payload_too_large",
            "invalid_image",
            "animated_image",
            "mime_mismatch",
            "image_dimensions",
            "upload_expired",
            "idempotency_conflict",
            "unauthorized",
            "not_eligible",
            "verified_identity_required",
          ].includes(upload.error) && (
            <button
              type="button"
              className="ob-text-button"
              onClick={onRetry}
            >
              Retry logo upload
            </button>
          )}
          {!!upload.retryAt && (
            <p className="ob-field-hint">
              Please allow a moment before retrying.
            </p>
          )}
        </div>
      )}
      {logo.status === "error" && onReload && (
        <div className="ob-logo-error" role="alert">
          <p>We couldn’t confirm your selected logo. Try loading it again.</p>
          <button
            type="button"
            className="ob-text-button"
            onClick={onReload}
          >
            Reload logo
          </button>
        </div>
      )}
    </section>
  );
}
