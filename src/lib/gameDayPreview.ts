// Game-day sample: opening /?preview=gameday or /picks?preview=gameday shows the lineup card and the
// picks where they sit on a game day. Nobody sees it without that link. Data: the last 2026 game (Sept 27)
// and the picks from that weekend.
import type { LineupGameInfo, LineupPitcher, LineupPlayerRow } from "@/lib/lineupDesign";

export const PREVIEW_QUERY = "preview=gameday";

export const isGameDayPreview = () =>
  typeof window !== "undefined" && new URLSearchParams(window.location.search).get("preview") === "gameday";

const shot = (id: number) =>
  `https://img.mlbstatic.com/mlb-photos/image/upload/d_people:generic:headshot:67:current.png/w_213,q_auto:best/v1/people/${id}/headshot/67/current`;

export const SAMPLE_GAME: LineupGameInfo = { opponent: "Nationals", isHome: false, dateLabel: "Sun Sep 27", timeLabel: "1:05 PM" };

export const SAMPLE_LINEUP: LineupPlayerRow[] = (
  [
    ["Francisco Lindor", "SS", 596019], ["Juan Soto", "LF", 665742], ["Bo Bichette", "3B", 666182],
    ["Carson Benge", "RF", 701807], ["Marcus Semien", "2B", 543760], ["Brett Baty", "1B", 683146],
    ["Luis Torrens", "C", 620443], ["A.J. Ewing", "CF", 805999], ["Ronny Mauricio", "DH", 677595],
  ] as [string, string, number][]
).map(([name, fieldPosition, id], i) => ({ position: i + 1, name, fieldPosition, imageUrl: shot(id) }));

export const SAMPLE_PITCHER: LineupPitcher = { name: "Sean Manaea", hand: "LHP" };

const base = {
  prediction_date: "2026-09-27", is_pitcher: false, predicted_hr: 0, predicted_rbis: 0, predicted_runs: 0, predicted_sb: 0,
  predicted_strikeouts: 0, predicted_innings_pitched: 0, predicted_saves: 0, predicted_win_loss: null as string | null,
  predicted_walks: 0, predicted_walks_allowed: 0, predicted_hr_allowed: 0, bet_amount: "$10",
};

export const SAMPLE_PICKS = [
  { ...base, id: "s1", player_name: "Juan Soto", player_id: 665742, player_image_url: shot(665742), status: "hot" as const, predicted_hr: 1, predicted_rbis: 1, predicted_runs: 1, confidence: 87, payout: "$262", description: "Soto is 10-for-28 with 2 HR over his last 7. Hot bat, lean over on total bases." },
  { ...base, id: "s2", player_name: "Sean Manaea", player_id: 640455, player_image_url: shot(640455), status: "hot" as const, is_pitcher: true, predicted_strikeouts: 5, predicted_innings_pitched: 5, predicted_walks_allowed: 1, predicted_hr_allowed: 1, predicted_win_loss: "W", confidence: 61, payout: "$280", description: "Look for about 5 strikeouts. Lean over on his strikeout line." },
  { ...base, id: "s3", player_name: "Jonah Tong", player_id: 804636, player_image_url: shot(804636), status: "cold" as const, is_pitcher: true, predicted_strikeouts: 5, predicted_innings_pitched: 4.2, predicted_walks_allowed: 2, predicted_win_loss: "L", confidence: 60, payout: "$270", description: "Tong's ERA is 4.60 lately. Lean under on his strikeout line." },
];
