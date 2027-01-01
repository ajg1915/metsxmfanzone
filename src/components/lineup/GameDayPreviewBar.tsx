import { Link, useLocation } from "react-router-dom";
import { PREVIEW_QUERY, isGameDayPreview } from "@/lib/gameDayPreview";

/** Small bar on the game-day sample, so it is never mistaken for a real game day. */
export default function GameDayPreviewBar() {
  const { pathname } = useLocation();
  if (!isGameDayPreview()) return null;
  const home = pathname === "/";
  const btn = "flex min-h-[44px] items-center rounded-xl bg-white px-4 text-[15px] font-extrabold text-[#0c2140]";
  return (
    <div className="fixed inset-x-3 z-[60] mx-auto flex max-w-xl items-center justify-between gap-3 rounded-2xl bg-[#123056] py-2 pl-4 pr-2 text-white shadow-2xl" style={{ bottom: "calc(96px + env(safe-area-inset-bottom, 0px))" }}>
      <span className="text-[15px] font-semibold leading-tight">Sample game day. Only this link shows it.</span>
      <span className="flex shrink-0 gap-2">
        {home && (
          <button type="button" className={btn} onClick={() => document.querySelector('[data-guide="lineup-row"]')?.scrollIntoView({ behavior: "smooth", block: "center" })}>
            Show me
          </button>
        )}
        <Link to={home ? `/picks?${PREVIEW_QUERY}` : `/?${PREVIEW_QUERY}`} className={btn}>{home ? "Picks" : "Home"}</Link>
      </span>
    </div>
  );
}
