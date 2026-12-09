import { Check, Cloud, LoaderCircle, AlertCircle } from "lucide-react";
export default function SaveStatus({ state, announce = true }) {
  const text =
    state.status === "saving"
      ? "Saving…"
      : state.status === "saved"
        ? "Saved"
        : state.status === "loading"
          ? "Loading your setup…"
          : state.status === "conflict"
            ? "Changes need a check"
            : state.status === "error"
              ? "Changes not saved"
              : "Unsaved changes";
  const Icon =
    state.status === "saved"
      ? Check
      : state.status === "saving"
        ? LoaderCircle
        : state.status === "error"
          ? AlertCircle
          : Cloud;
  return (
    <span
      className={`ob-save-status ob-save-${state.status}`}
      role={announce ? "status" : undefined}
      aria-live={announce ? "polite" : undefined}
      aria-hidden={!announce || undefined}
    >
      <Icon size={15} aria-hidden="true" />
      {text}
    </span>
  );
}
