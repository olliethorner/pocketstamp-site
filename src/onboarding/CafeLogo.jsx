import { ImageOff } from "lucide-react";
import { cafeInitials } from "./onboardingPreviewTheme.js";
export default function CafeLogo({
  draft,
  logo,
  className = "",
  fit = "contain",
}) {
  const status = logo?.status || "missing";
  return (
    <span className={`ob-shared-logo ${className}`}>
      {status === "ready" ? (
        <img
          src={logo.url}
          alt={`${draft.cafeName || "Your business"} logo`}
          style={{ objectFit: fit }}
          onError={logo.onError}
        />
      ) : status === "missing" ? (
        <span aria-label="Temporary initials; add your business logo">
          {cafeInitials(draft.cafeName)}
        </span>
      ) : (
        <span
          role="img"
          aria-label={
            status === "loading"
              ? "Preparing logo preview"
              : "Logo preview unavailable"
          }
        >
          <ImageOff size={24} aria-hidden="true" />
        </span>
      )}
    </span>
  );
}
