import { useEffect, useRef, useState } from "react";
import { X, ArrowUpRight } from "lucide-react";
import WalletPreview from "./WalletPreview.jsx";
import JoinPagePreview from "./JoinPagePreview.jsx";
import PosterPreview from "./PosterPreview.jsx";
const titles = {
  wallet: "Your Wallet card",
  join: "Your Join Page",
  poster: "Your business poster",
};
function Preview({ surface, draft, experience, logo, compact = false }) {
  return surface === "wallet" ? (
    <WalletPreview draft={draft} logo={logo} compact={compact} />
  ) : surface === "join" ? (
    <JoinPagePreview
      draft={draft}
      experience={experience}
      logo={logo}
      compact={compact}
    />
  ) : (
    <PosterPreview
      draft={draft}
      experience={experience}
      logo={logo}
      compact={compact}
    />
  );
}
export default function ExperienceReview({ draft, experience, logo, onEdit, caption = "Your saved design · Preview only" }) {
  const [inspect, setInspect] = useState(null),
    dialog = useRef(null);
  useEffect(() => {
    if (inspect) dialog.current?.showModal();
    else dialog.current?.close();
  }, [inspect]);
  return (
    <section
      className="ob-experience-review"
      aria-label="Your customer experience"
    >
      <div className="ob-section-heading">
        <span className="ob-eyebrow">Every little touchpoint</span>
        <h2>From the first scan to their next reward.</h2>
      </div>
      <div className="ob-review-surfaces">
        {Object.entries(titles).map(([id, title]) => (
          <article key={id}>
            <div
              className={`ob-review-thumbnail ob-thumb-${id}`}
              aria-hidden="true"
              inert
            >
              <div>
                <Preview
                  surface={id}
                  draft={draft}
                  experience={experience}
                  logo={logo}
                  compact
                />
              </div>
            </div>
            <h3>{title}</h3>
            <p>
              {id === "wallet"
                ? "A little reminder, always on hand."
                : id === "join"
                  ? "A warm welcome to your loyalty."
                  : "Their journey starts at your counter."}
            </p>
            <div className="ob-review-actions">
              <button
                type="button"
                className="ob-text-button"
                onClick={() => setInspect(id)}
                aria-label={`Inspect ${title.toLowerCase()}`}
              >
                Inspect
              </button>
              {onEdit && <button
                type="button"
                className="ob-text-button"
                onClick={() => onEdit(id)}
                aria-label={`Edit ${title.toLowerCase()}`}
              >
                Edit <ArrowUpRight size={14} aria-hidden="true" />
              </button>}
            </div>
          </article>
        ))}
      </div>
      <dialog
        ref={dialog}
        className="ob-inspect-dialog"
        aria-labelledby="ob-inspect-title"
        onClose={() => setInspect(null)}
        onClick={(e) => {
          if (e.target === e.currentTarget) setInspect(null);
        }}
      >
        {inspect && (
          <>
            <header>
              <h2 id="ob-inspect-title">{titles[inspect]}</h2>
              <button
                type="button"
                className="ob-icon-button"
                aria-label="Close preview"
                autoFocus
                onClick={() => setInspect(null)}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </header>
            <div className="ob-inspect-content">
              <Preview
                surface={inspect}
                draft={draft}
                experience={experience}
                logo={logo}
              />
            </div>
            <p className="ob-field-hint">{caption}</p>
          </>
        )}
      </dialog>
    </section>
  );
}
