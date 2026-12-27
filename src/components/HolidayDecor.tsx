import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { useDevice } from "@/hooks/use-device";
import { getHoliday } from "@/lib/holiday";

// Routes where nothing should float over the picture or the tools.
const SKIP = ["/admin", "/tv", "/live", "/metsxmfanzone", "/spring-training-live", "/gameday-live", "/private-live", "/auth", "/logout"];

const FLAKES: Record<string, string[]> = {
  christmas: ["❄", "❅", "❆"],
  thanksgiving: ["🍂", "🍁", "🍂"],
  newyear: ["✦", "★", "■"],
};
// New Year's confetti: site orange, white, light blue and gold.
const CONFETTI = ["#FF5910", "#ffffff", "#6FA8FF", "#FFD166"];

// Soft falling snow (Christmas), leaves (Thanksgiving) or confetti (New Year's). Decorative only, never blocks taps.
// HolidayFall draws it; HolidayDecor decides where it shows on the website. The TV dashboard uses HolidayFall directly.
export function HolidayFall({ count = 22, big = false }: { count?: number; big?: boolean }) {
  const { search } = useLocation();
  const [reduced, setReduced] = useState(true);
  const holiday = getHoliday(new Date(), search);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: (i * 97) % 100,
        size: (12 + ((i * 7) % 14)) * (big ? 2 : 1),
        dur: 11 + ((i * 5) % 9),
        delay: -((i * 3) % 14),
        drift: ((i % 5) - 2) * 18,
        glyph: i % 3,
      })),
    [count, big],
  );

  if (!holiday || reduced) return null;
  const glyphs = FLAKES[holiday];

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[5] overflow-hidden">
      <style>{`@keyframes holiday-fall{0%{transform:translate3d(0,-8vh,0) rotate(0)}100%{transform:translate3d(var(--dx),108vh,0) rotate(360deg)}}`}</style>
      {pieces.map((p, i) => (
        <span
          key={i}
          style={{
            position: "absolute",
            top: 0,
            left: `${p.left}%`,
            fontSize: p.size,
            opacity: holiday === "newyear" ? 0.75 : 0.55,
            color: holiday === "newyear" ? CONFETTI[i % CONFETTI.length] : "#fff",
            textShadow: holiday === "christmas" ? "0 0 4px rgba(120,170,255,.8)" : undefined,
            animation: `holiday-fall ${p.dur}s linear ${p.delay}s infinite`,
            ["--dx" as string]: `${p.drift}px`,
          }}
        >
          {glyphs[p.glyph]}
        </span>
      ))}
    </div>
  );
}

export function HolidayDecor() {
  const { pathname } = useLocation();
  const { isTV, isTVDevice } = useDevice();
  if (isTV || isTVDevice) return null;
  if (SKIP.some((p) => pathname === p || pathname.startsWith(p + "/"))) return null;
  return <HolidayFall />;
}
