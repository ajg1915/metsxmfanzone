import { useEffect, useState } from "react";
import { ArrowRight, Play } from "lucide-react";
import { Player, VideoThumb, type YtVideo } from "@/components/podcast/MemberVideoSections";
import logo from "@/assets/metsxmfanzone-logo.png";

// "Past Shows" for visitors who aren't signed in: real shows from our YouTube channel that play right here.
// New shows appear by themselves. If the channel can't be reached, the section hides.
const YOUTUBE_URL = "https://www.youtube.com/@MetsXMFanZonePodcast";
const NOT_A_SHOW = /new logo|dreamtrack/i;

const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" }) : "";
// Titles are written with #hashtags at the end for YouTube; they only get in the way here.
const cleanTitle = (t: string) => t.replace(/\s*#\w+/g, "").trim() || t;

export default function PastShowsSection() {
  const [videos, setVideos] = useState<YtVideo[] | null>(null);
  const [playing, setPlaying] = useState<YtVideo | null>(null);

  useEffect(() => {
    let live = true;
    fetch("/api/youtube-feed")
      .then((r) => r.json())
      .then((j) => live && setVideos((Array.isArray(j?.videos) ? j.videos : []).filter((v: YtVideo) => !NOT_A_SHOW.test(v.title)).slice(0, 8)))
      .catch(() => live && setVideos([]));
    return () => { live = false; };
  }, []);

  if (videos && !videos.length) return null;

  return (
    <section className="relative py-6 sm:py-12" aria-label="Past shows">
      <div className="mx-auto max-w-[1240px] sm:px-6">
        <div className="mb-4 flex items-center justify-between gap-3 sm:mb-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <img src={logo} alt="" className="h-8 w-8 shrink-0 object-contain sm:h-10 sm:w-10" />
            <h2 className="font-display text-[28px] uppercase leading-none text-white sm:text-[clamp(32px,4vw,48px)]">Past Shows</h2>
          </div>
          <a href={YOUTUBE_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 text-sm font-bold text-[#ff7a3d] hover:underline sm:text-base">
            All shows <ArrowRight className="h-4 w-4" />
          </a>
        </div>
        {/* Phones swipe sideways; computers see two rows of four */}
        <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 scrollbar-hide md:grid md:grid-cols-4 md:gap-4 md:overflow-visible">
          {(videos ?? Array.from({ length: 4 }, () => null)).map((v, i) =>
            v ? (
              <button key={v.id} type="button" onClick={() => setPlaying(v)} aria-label={`Play ${cleanTitle(v.title)}, ${day(v.published)}`}
                className="group flex w-[78%] shrink-0 flex-col justify-start snap-start overflow-hidden rounded-2xl border border-white/10 bg-[#0d1a2e] text-left transition-colors hover:border-[#ff5910]/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white sm:w-[45%] md:w-auto">
                <span className="relative block aspect-video w-full overflow-hidden bg-[#0d1b30]">
                  <VideoThumb id={v.id} first={v.thumbnail} alt="" className="absolute inset-0 h-full w-full object-cover" />
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#ff5910] shadow-lg transition-transform group-hover:scale-110">
                      <Play className="ml-0.5 h-5 w-5 fill-white text-white" />
                    </span>
                  </span>
                </span>
                <span className="block p-3.5">
                  <span className="line-clamp-2 text-[15px] font-bold leading-snug text-white">{cleanTitle(v.title)}</span>
                  <span className="mt-1 block text-[13px] text-[#a9b7cb]">{day(v.published)}</span>
                </span>
              </button>
            ) : (
              <div key={i} className="aspect-[4/3] w-[78%] shrink-0 animate-pulse rounded-2xl bg-white/[0.06] sm:w-[45%] md:w-auto" />
            ),
          )}
        </div>
      </div>
      {playing && <Player video={playing} onClose={() => setPlaying(null)} />}
    </section>
  );
}
