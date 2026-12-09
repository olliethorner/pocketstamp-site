import { useEffect, useRef, useState } from "react";

// Local illustration clocks only. No customer, merchant, API or storage access.
export function useStoryClock(duration) {
  const ref = useRef(null);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [activeTab, setActiveTab] = useState(!document.hidden);
  const [reducedMotion, setReducedMotion] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting && entry.intersectionRatio >= .15), { threshold: .15 });
    observer.observe(ref.current);
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => setReducedMotion(media.matches);
    const tab = () => setActiveTab(!document.hidden);
    media.addEventListener("change", motion); document.addEventListener("visibilitychange", tab);
    return () => { observer.disconnect(); media.removeEventListener("change", motion); document.removeEventListener("visibilitychange", tab); };
  }, []);
  const running = visible && activeTab && !paused && !reducedMotion;
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => setElapsed(t => (t + 100) % duration), 100);
    return () => clearInterval(timer);
  }, [duration, running]);
  return { ref, elapsed, reducedMotion, paused, togglePaused: () => setPaused(p => !p), pause: () => setPaused(true), seek: time => setElapsed(time % duration), running };
}
