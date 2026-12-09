export default function SetupProgress({contentItems, step, onStep, disabled = false, fiveSteps = false}) {
  return (
        <nav className={`ob-progress${fiveSteps ? " ob-progress-local" : ""}`} aria-label="Your setup progress">
          <ol>
            {contentItems.map((item, index) => (
              <li key={item.id}>
                <button
                  type="button"
                  aria-current={item.id === step ? "step" : undefined}
                  onClick={() => onStep(item.id)}
                  disabled={disabled}
                >
                  <span className="ob-step-number">{index + 1}</span>
                  <span>{item.label}</span>
                </button>
              </li>
            ))}
          </ol>
          <span className="ob-progress-caption">Build your PocketStamp</span>
        </nav>
  );
}
