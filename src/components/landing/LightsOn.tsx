import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { usePlansConfig, formatPrice } from "@/lib/plansConfig";
import badge from "@/assets/metsxmfanzone-logo-auth.png";
import { ballparkScene } from "./ballparkScene";
import "./LightsOn.css";

// The branded opening for people who aren't signed in ("home") and for the sign-in and join pages ("login").
const SLOGAN = "The ultimate destination where the fans go";
const FIRST_SPRING_GAME = Date.UTC(2027, 1, 19, 18, 10); // Fri Feb 19 2027, 1:10 PM ET vs Marlins

function Countdown() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const s = Math.floor((FIRST_SPRING_GAME - now) / 1000);
  if (s <= 0) return null;
  const two = (n: number) => String(n).padStart(2, "0");
  const parts: [string, string][] = [[String(Math.floor(s / 86400)), "days"], [two(Math.floor(s / 3600) % 24), "hours"], [two(Math.floor(s / 60) % 60), "minutes"], [two(s % 60), "seconds"]];
  return (
    <div className="lo-count">
      <p>First Spring Training game</p>
      {parts.map(([n, l]) => <div key={l}><b>{n}</b><span>{l}</span></div>)}
    </div>
  );
}

export default function LightsOn({ variant, countdown = true }: { variant: "home" | "login"; countdown?: boolean }) {
  const { config } = usePlansConfig();
  const ref = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState("");
  const [wide, setWide] = useState(false);
  const seenKey = `mxf-lights-${variant}`;
  const [phase, setPhase] = useState<"wait" | "play" | "still">(() => {
    try { return sessionStorage.getItem(seenKey) ? "still" : "wait"; } catch { return "wait"; }
  });

  // Draw the ballpark for this box, and again only when its width changes (turning a phone, resizing a window).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let last = 0;
    const draw = () => {
      const W = el.clientWidth, H = el.clientHeight;
      if (!W || !H || Math.abs(W - last) < 2) return;
      last = W;
      const big = variant === "home" ? window.innerWidth >= 768 : window.innerWidth >= 1024;
      setWide(big);
      if (variant === "home") {
        setScene(big
          ? ballparkScene(W, H, 0.47, [[0.533, 0.175, W / 1200], [0.942, 0.175, W / 1200], [0.067, 0.25, (0.8 * W) / 1200], [0.392, 0.3, (0.6 * W) / 1200]], Math.max(0.8, (1.1 * W) / 1200), "loh")
          : ballparkScene(W, H, 0.4, [[0.118, 0.19, 0.72], [0.882, 0.19, 0.72], [0.056, 0.3, 0.42], [0.944, 0.3, 0.42]], 0.72, "loh"));
      } else {
        setScene(big
          ? ballparkScene(W, H, 0.53, [[0.11, 0.2, W / 720], [0.89, 0.2, W / 720], [0.045, 0.385, W / 1360], [0.955, 0.385, W / 1360]], Math.max(0.8, W / 680), "lol")
          : ballparkScene(W, H, 0.62, [[0.1, 0.34, 0.62], [0.9, 0.34, 0.62]], 0.62, "lol"));
      }
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    return () => ro.disconnect();
  }, [variant]);

  // Don't play behind the loading screen: start when it has gone (never wait more than 12 seconds).
  useEffect(() => {
    if (phase !== "wait") return;
    const root = document.documentElement;
    const start = () => {
      setPhase("play");
      try { sessionStorage.setItem(seenKey, "1"); } catch { /* ignore */ }
    };
    if (!root.classList.contains("splash")) { start(); return; }
    const mo = new MutationObserver(() => { if (!root.classList.contains("splash")) start(); });
    mo.observe(root, { attributes: true, attributeFilter: ["class"] });
    const t = window.setTimeout(start, 12000);
    return () => { mo.disconnect(); window.clearTimeout(t); };
  }, [phase, seenKey]);

  const aim = (variant === "home"
    ? wide ? { "--bx": "25%", "--by": "4%", "--fx": "75%", "--fy": "54%" } : { "--bx": "0%", "--by": "-26%", "--fx": "50%", "--fy": "24%" }
    : wide ? { "--bx": "0%", "--by": "-10%", "--fx": "50%", "--fy": "40%" } : { "--bx": "0%", "--by": "4%", "--fx": "50%", "--fy": "54%" }) as CSSProperties;

  return (
    <div ref={ref} style={aim} className={`lo lo-${variant} ${countdown ? "" : "lo-nocount"} ${phase === "wait" ? "lo-wait" : phase === "still" ? "lo-still" : ""}`}>
      <div className="lo-scene" dangerouslySetInnerHTML={{ __html: scene }} />
      <div className="lo-dim" />
      <div className="lo-shade" />
      <div className="lo-ball" aria-hidden="true"><b /><i /></div>
      <div className="lo-flash" />
      <div className="lo-badge"><img src={badge} alt="MetsXMFanZone" width={587} height={560} /></div>
      <div className="lo-txt">
        <h1>{SLOGAN}</h1>
        <p className="lo-sub">Live shows, streams, the podcast and daily Mets news.</p>
        {variant === "home" && (
          <>
            <Link to="/auth?mode=signup" className="lo-cta">Join for {formatPrice(config.premium.price)} a month</Link>
            <p className="lo-member">Already a member?&nbsp;<Link to="/auth?mode=login" className="py-2 font-extrabold underline">Log in</Link></p>
            {countdown ? <Countdown /> : <p className="lo-weekly">{config.weekly.name} is {formatPrice(config.weekly.price)}. Cancel anytime.</p>}
          </>
        )}
      </div>
    </div>
  );
}
