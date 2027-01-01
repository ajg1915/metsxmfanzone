import { useQuery } from "@tanstack/react-query";

// Player photos.
// Dec 2026: during the MLB lockout, MLB's photo server shows a blank silhouette for every player
// (mlb.com too). ESPN still has real headshots, so we match players by name to ESPN's Mets roster
// and fall back to MLB's photo when there's no match (MLB photos come back after the lockout).

const ESPN_METS = "https://site.api.espn.com/apis/site/v2/sports/baseball/mlb/teams/21/roster";

export const normName = (n: string) =>
  n
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\b(jr|sr|ii|iii|iv)\b\.?/g, "")
    .replace(/[^a-z]/g, "");

export const mlbHeadshot = (id: number | string, w = 213) =>
  `https://img.mlbstatic.com/mlb-photos/image/upload/d_people:generic:headshot:67:current.png/w_${w},q_auto:best/v1/people/${id}/headshot/67/current`;

type EspnAthlete = { displayName?: string; fullName?: string; headshot?: { href?: string } };

async function loadEspnPhotos(): Promise<Record<string, string>> {
  const r = await fetch(ESPN_METS);
  if (!r.ok) return {};
  const body = await r.json();
  const list: EspnAthlete[] = (body.athletes || []).flatMap((g: { items?: EspnAthlete[] } | EspnAthlete) =>
    "items" in g && Array.isArray(g.items) ? g.items : [g as EspnAthlete],
  );
  const map: Record<string, string> = {};
  for (const a of list) {
    const href = a.headshot?.href;
    const name = a.fullName || a.displayName;
    if (href && name) map[normName(name)] = href;
  }
  return map;
}

/** Name -> ESPN headshot for the Mets roster (cached for the visit). */
export function useMetsPhotos(enabled = true) {
  const { data } = useQuery({ queryKey: ["espn-mets-photos"], queryFn: loadEspnPhotos, enabled, staleTime: 6 * 3600_000, retry: 1 });
  return data || {};
}

/** Best photo for a player: ESPN by name, else MLB by id. */
export const playerPhoto = (photos: Record<string, string>, name: string | undefined, id: number | string | undefined, w = 213) =>
  (name && photos[normName(name)]) || (id ? mlbHeadshot(id, w) : "");
