import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import ballpark from "@/assets/fanart-mets-spring.jpg";

// Spring Training results on the TV: one scoreboard card per game, drawn here, so a game never needs a picture of
// its own. Scores come from MLB's public schedule. Shows this spring once a game is final, last spring until then.

const METS = 121;
const SEASON = 2027;
const ET = "America/New_York";
// The cap logos made for dark backgrounds (the regular ones disappear on navy).
const cap = (id: number) => `https://www.mlbstatic.com/team-logos/team-cap-on-dark/${id}.svg`;
const regular = (id: number) => `https://www.mlbstatic.com/team-logos/${id}.svg`;

type Result = { id: number; date: string; isHome: boolean; opponent: string; oppId: number; mets: number; opp: number };

async function loadSeason(season: number): Promise<Result[]> {
  const res = await fetch(
    `https://statsapi.mlb.com/api/v1/schedule?sportId=1&teamId=${METS}&season=${season}&gameType=S&startDate=${season}-02-01&endDate=${season}-04-05`,
  );
  if (!res.ok) throw new Error("results");
  const json = await res.json();
  const out: Result[] = [];
  for (const day of json.dates ?? []) {
    for (const g of day.games ?? []) {
      const { home, away } = g.teams ?? {};
      // A called-off game can be marked final too, but it has no score.
      if (g.status?.abstractGameState !== "Final" || home?.score == null || away?.score == null) continue;
      const isHome = home.team.id === METS;
      const [us, them] = isHome ? [home, away] : [away, home];
      out.push({ id: g.gamePk, date: g.gameDate, isHome, opponent: them.team.name, oppId: them.team.id, mets: us.score, opp: them.score });
    }
  }
  return out.sort((a, b) => +new Date(b.date) - +new Date(a.date));
}

const Team = ({ id, score, lost }: { id: number; score: number; lost: boolean }) => (
  <span className="flex items-center gap-[0.8vw]">
    <img
      src={cap(id)}
      alt=""
      loading="lazy"
      className="h-[3.6vw] min-h-[46px] w-[3.6vw] min-w-[46px] object-contain drop-shadow-[0_3px_8px_rgba(0,0,0,0.7)]"
      onError={(e) => { if (!e.currentTarget.dataset.swapped) { e.currentTarget.dataset.swapped = "1"; e.currentTarget.src = regular(id); } }}
    />
    <span className={`font-display text-[max(3.9vw,50px)] leading-none tabular-nums ${lost ? "text-[#b4c3d9]" : "text-white"}`}>{score}</span>
  </span>
);

export function TVSpringResults() {
  const navigate = useNavigate();
  const { data } = useQuery({
    queryKey: ["tv-spring-results", SEASON],
    staleTime: 10 * 60_000,
    refetchInterval: 10 * 60_000,
    queryFn: async () => {
      const now = await loadSeason(SEASON);
      return now.length ? { season: SEASON, games: now.slice(0, 15) } : { season: SEASON - 1, games: (await loadSeason(SEASON - 1)).slice(0, 15) };
    },
  });
  if (!data?.games.length) return null;

  return (
    <section aria-label="Spring Training results" className="relative mt-[2.4vh]">
      <div className="mb-[1vh] flex items-center gap-3 pl-[0.2vw]">
        <span aria-hidden="true" className="h-[1.2rem] w-[4px] rounded-full bg-[color:var(--tv-accent)]" />
        <h2 className="text-[1.1rem] font-bold text-[color:var(--tv-text)]">Spring Training Results</h2>
        <span className="text-[0.95rem] text-[color:var(--tv-subtext)]">{data.season}</span>
      </div>
      <div className="flex gap-[1vw] overflow-x-auto px-[0.6vw] py-[1.4vh] scrollbar-none">
        {data.games.map((g) => {
          const won = g.mets > g.opp, lost = g.mets < g.opp;
          const day = new Date(g.date).toLocaleDateString("en-US", { timeZone: ET, weekday: "short", month: "short", day: "numeric" });
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => navigate("/spring-training-live")}
              onFocus={(e) => e.currentTarget.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" })}
              aria-label={`Mets ${won ? "won" : lost ? "lost" : "tied"} ${g.mets} to ${g.opp} ${g.isHome ? "against" : "at"} ${g.opponent}, ${day}`}
              className="relative flex aspect-video w-[20vw] min-w-[260px] shrink-0 flex-col overflow-hidden rounded-[0.6rem] border-0 bg-[#07111d] text-left focus:outline-none"
            >
              <img src={ballpark} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
              <span aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(7,17,29,0.9)_0%,rgba(9,38,74,0.78)_50%,rgba(7,17,29,0.94)_100%)]" />
              <span className="relative flex items-center justify-between px-[0.9vw] pt-[0.9vh] text-[0.9rem] font-bold text-white">
                <span>{day}</span>
                <span>Final</span>
              </span>
              <span className="relative flex flex-1 items-center justify-center gap-[1.1vw]">
                <Team id={METS} score={g.mets} lost={lost} />
                <span aria-hidden className="h-[55%] w-px bg-[#8fb4dc]/40" />
                <Team id={g.oppId} score={g.opp} lost={won} />
              </span>
              <span className={`relative flex items-center justify-between gap-3 px-[0.9vw] py-[0.8vh] text-[0.95rem] font-bold text-white ${won ? "bg-[#d43700]" : "bg-[#173a66]"}`}>
                <span className="truncate">{g.isHome ? "vs" : "at"} {g.opponent}</span>
                <span className="shrink-0">{won ? "Mets win" : lost ? "Loss" : "Tie"}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
