import { Link } from "react-router-dom";
import { useMetsPhotos, normName } from "@/lib/playerPhotos";
import logo from "@/assets/metsxmfanzone-logo.png";
import { PREVIEW_QUERY, SAMPLE_PICKS, isGameDayPreview } from "@/lib/gameDayPreview";

type Pick = (typeof SAMPLE_PICKS)[number];
const pickLine = (p: Pick) =>
  (p.is_pitcher
    ? [p.predicted_strikeouts && `${p.predicted_strikeouts} K`, p.predicted_innings_pitched && `${p.predicted_innings_pitched} IP`, p.predicted_win_loss && (p.predicted_win_loss === "W" ? "Win" : "Loss")]
    : [p.predicted_hr && `${p.predicted_hr} HR`, p.predicted_rbis && `${p.predicted_rbis} RBI`, p.predicted_runs && `${p.predicted_runs} R`]
  ).filter(Boolean).join(" · ");

/** Home page picks, right under the lineup. Only in the game-day sample for now. */
export default function HomePicksRow() {
  const photos = useMetsPhotos(isGameDayPreview());
  if (!isGameDayPreview()) return null;
  return (
    <section className="container mx-auto max-w-7xl px-4 py-3 sm:px-6 lg:px-8" aria-label="Anthony's picks">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <img src={logo} alt="" className="h-7 w-7 shrink-0 rounded-lg object-cover sm:h-9 sm:w-9" />
          <h2 className="truncate text-sm font-bold text-foreground sm:text-xl md:text-2xl">Anthony's Picks</h2>
        </div>
        <Link to={`/picks?${PREVIEW_QUERY}`} className="flex min-h-[44px] shrink-0 items-center text-[15px] font-bold text-[#ff8a52]">See all</Link>
      </div>
      <div className="grid gap-2.5 md:grid-cols-3 md:gap-4">
        {SAMPLE_PICKS.map((p) => (
          <Link key={p.id} to={`/picks?${PREVIEW_QUERY}`} className="flex min-w-0 items-center gap-3 rounded-2xl bg-[#0c2140] p-3" style={{ border: "1px solid rgba(255,255,255,.14)" }}>
            <img src={photos[normName(p.player_name)] || p.player_image_url} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-full bg-white/10 object-cover" />
            <span className="min-w-0 flex-1">
              <b className="block truncate text-[17px] leading-tight text-white">{p.player_name}</b>
              <span className="mt-0.5 block text-[15px] font-semibold text-[#d3dfee]">{pickLine(p)}</span>
            </span>
            <span className="shrink-0 text-right">
              <b className="block font-display text-[26px] leading-none text-[#ff8a52]">{p.confidence}%</b>
              <span className="text-xs text-[#c3d0e0]">confidence</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
