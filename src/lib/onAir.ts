import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toCorsProxyUrl } from "@/lib/streamProxy";

// "Live" in the admin only means a stream is switched on. These helpers answer the question fans care about:
// is a real broadcast running right now? A stream is on air when it is switched on, is not set to
// "Show offline", and its feed is answering. Labels use this; who can watch what is not affected.

const RESULT_MS = 45_000;
const checks = new Map<string, { at: number; result: Promise<boolean> }>();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function readPlaylist(url: string): Promise<string | null> {
  // Direct first, then through the proxy in case the server blocks cross-site requests.
  for (const u of [url, toCorsProxyUrl(url)]) {
    try {
      const res = await fetch(u, { cache: "no-store" });
      if (!res.ok) continue;
      const text = await res.text();
      return text.includes("#EXT") ? text : null;
    } catch {
      /* blocked or unreachable: try the next address */
    }
  }
  return null;
}

async function probe(url: string): Promise<boolean> {
  const first = await readPlaylist(url);
  if (!first || first.includes("#EXT-X-ENDLIST")) return false;
  // A list of qualities never changes while it runs, so an answer is enough.
  if (!first.includes("#EXTINF")) return true;
  // A running feed keeps rewriting its playlist; a leftover file from an old broadcast does not.
  const target = Number(/#EXT-X-TARGETDURATION:(\d+)/.exec(first)?.[1]) || 6;
  await wait(Math.min(target + 2, 14) * 1000);
  const second = await readPlaylist(url);
  return !!second && second !== first;
}

/** Is this feed broadcasting? One check is shared by everything on the page that uses the same feed. */
export function isFeedRunning(rawUrl: string): Promise<boolean> {
  const url = rawUrl.trim();
  // Only playlists can be tested. Other links (embeds, video files) are trusted as switched on.
  if (!/\.m3u8(\?|$)/i.test(url)) return Promise.resolve(!!url);
  const hit = checks.get(url);
  if (hit && Date.now() - hit.at < RESULT_MS) return hit.result;
  const result = probe(url).catch(() => false);
  checks.set(url, { at: Date.now(), result });
  return result;
}

type OnAir = { on: string[]; offline: string[] };

/** Ids of the streams that are really on air right now. */
export const fetchOnAirIds = async (): Promise<string[]> => (await fetchOnAir()).on;

/** `on`: really broadcasting. `offline`: the admin turned "Show offline" on. */
async function fetchOnAir(): Promise<OnAir> {
  const { data: auth } = await supabase.auth.getSession();
  const signedIn = !!auth.session;
  // Signed-out visitors can't read feed addresses, so for them the admin switches decide.
  const { data } = await (supabase as any)
    .from(signedIn ? "live_streams" : "live_streams_public")
    .select(signedIn ? "id, offline_loop, stream_url" : "id, offline_loop")
    .eq("published", true)
    .eq("status", "live");
  const rows = (data || []) as { id: string; offline_loop?: boolean | null; stream_url?: string | null }[];
  const offline = rows.filter((s) => s.offline_loop).map((s) => s.id);
  const on = rows.filter((s) => !s.offline_loop);
  if (!signedIn) return { on: on.map((s) => s.id), offline };
  const running = await Promise.all(on.map((s) => isFeedRunning(s.stream_url || "")));
  return { on: on.filter((_, i) => running[i]).map((s) => s.id), offline };
}

/** Live check for labels, refreshed every minute while the page is open. */
export function useOnAir() {
  const { data } = useQuery({
    queryKey: ["on-air-streams"],
    queryFn: fetchOnAir,
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: 1,
  });
  return {
    any: !!data && data.on.length > 0,
    isOnAir: (id?: string | null) => !!id && !!data && data.on.includes(id),
    /** Label for a switched-on stream that isn't broadcasting. Our channels are never called "off air". */
    restLabel: (id?: string | null) => (!!id && !!data && data.offline.includes(id) ? "Offline" : "Back soon"),
  };
}
