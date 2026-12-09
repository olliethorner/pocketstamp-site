import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, X } from "lucide-react";
import { claimFirstVisit, firstVisitMilestone, startCelebrationCountdown } from "./activationCelebration.js";

export default function ActivationCelebration({ activation }) {
  const milestone = firstVisitMilestone(activation);
  const identity = milestone?.identity || "";
  const key = milestone?.key, firstStampAt = milestone?.firstStampAt, expiresAt = milestone?.expiresAt;
  const [shown, setShown] = useState(null);
  const element = useRef(null);
  const dismiss = useCallback(() => setShown(null), []);

  useEffect(() => {
    if (!identity) return;
    const event = { key, identity, firstStampAt, expiresAt };
    let current = true, attempted = false;
    const showWhenVisible = () => {
      if (attempted || document.visibilityState === "hidden") return;
      attempted = true;
      void claimFirstVisit(event, () => current).then(claimed => {
        if (current && claimed && Date.now() < expiresAt) setShown(event);
      });
    };
    showWhenVisible();
    document.addEventListener("visibilitychange", showWhenVisible);
    return () => {
      current = false;
      document.removeEventListener("visibilitychange", showWhenVisible);
    };
  }, [key, identity, firstStampAt, expiresAt]);

  const visible = Boolean(milestone && shown?.identity === identity);
  useEffect(() => {
    if (!visible || !element.current) return;
    return startCelebrationCountdown(element.current, shown.expiresAt, dismiss);
  }, [visible, shown, dismiss]);

  if (!visible) return null;
  return <section ref={element} className="md-activation-complete md-activation-notice"
    role="status" aria-label="First loyalty visit complete" aria-live="polite" aria-atomic="true">
    <CheckCircle2 size={21} aria-hidden="true" />
    <div><strong>Your first loyalty visit is complete.</strong><p>Your business is up and running. Your Launch Kit is always here when you need it.</p></div>
    <a href="/merchant/get-customers" onClick={dismiss}>Launch Kit <ArrowRight size={16} aria-hidden="true" /></a>
    <button type="button" className="md-activation-dismiss" aria-label="Dismiss first-visit notification" onClick={dismiss}><X size={18} aria-hidden="true" /></button>
  </section>;
}
