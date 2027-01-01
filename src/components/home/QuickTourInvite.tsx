import { useEffect, useState } from "react";
import "./phoneHome.css";

const INVITE_KEY = "mxfz_quick_tour_done";

/** "New here?" bar. It never opens the tour by itself and stays gone once tapped or closed. */
export function QuickTourInvite({ onStart }: { onStart: () => void }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    try { if (localStorage.getItem(INVITE_KEY)) return; } catch { return; }
    // Wait for the loading screen and the ballpark opening, so Join is seen first.
    let clear = 0;
    const t = window.setInterval(() => {
      clear = document.documentElement.classList.contains("splash") ? 0 : clear + 500;
      if (clear >= 5000) { window.clearInterval(t); setOn(true); }
    }, 500);
    return () => window.clearInterval(t);
  }, []);
  const done = () => { setOn(false); try { localStorage.setItem(INVITE_KEY, "1"); } catch { /* storage off */ } };
  if (!on) return null;
  return (
    <div className="ph-invite" role="region" aria-label="Quick tour">
      <div><b>New here?</b><span>See how it works in 3 taps</span></div>
      <div className="flex items-center">
        <button type="button" className="ph-go" onClick={() => { done(); onStart(); }}>Show me</button>
        <button type="button" className="ph-no" aria-label="No thanks" onClick={done}><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
      </div>
    </div>
  );
}
