import { useState } from "react";
import AsyncContent from "../../AsyncContent.jsx";
import "./visualDemo.css";

export default function DemoDisclosure({ title, children }) {
  const [hasOpened, setHasOpened] = useState(false);

  return (
    <details
      className="ps-visual-disclosure"
      onToggle={(event) => {
        if (event.currentTarget.open) setHasOpened(true);
      }}
    >
      <summary>{title}</summary>
      {/* Defer the first render/import, then retain progress when closed. */}
      {hasOpened && <div><AsyncContent label="Loading walkthrough…">{children}</AsyncContent></div>}
    </details>
  );
}
