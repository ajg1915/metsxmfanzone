import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Play } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { listPublishedArticles } from "@/lib/articlesApi";
import { usePlansConfig, PLAN_IDS, formatPrice, type PlanId } from "@/lib/plansConfig";
import { useOnAir } from "@/lib/onAir";
import { useRadioStatus } from "@/lib/podcastRadio";
import { useNotifications } from "@/hooks/useNotifications";
import { useSubscription } from "@/hooks/useSubscription";
import { useToast } from "@/hooks/use-toast";
import { useBotGuard } from "@/utils/botGuard";
import { FitImage } from "@/components/FitImage";
import { HolidayRibbon } from "@/components/HolidayRibbon";
import LazySection from "@/components/LazySection";
import LightsOn from "@/components/landing/LightsOn";
import { METSXMFANZONE_SOCIALS } from "@/components/SocialLinksSection";
import PodcastLivePlayer, { usePodcastLive } from "@/components/podcast/PodcastLivePlayer";
import MemberVideoSections from "@/components/podcast/MemberVideoSections";
import MemberGearSection from "@/components/MemberGearSection";
import ServiceFeedbackCard from "@/components/ServiceFeedbackCard";
import LiveStreamsSection from "@/components/LiveStreamsSection";
import RegularSeasonSeriesSection from "@/components/RegularSeasonSeriesSection";
import HomeLineupRow from "@/components/lineup/HomeLineupRow";
import { isGameDayPreview } from "@/lib/gameDayPreview";
import HomePicksRow from "@/components/lineup/HomePicksRow";
import GameDayPreviewBar from "@/components/lineup/GameDayPreviewBar";
import { daysUntil, fmt, useNow, useSpringGames, FALLBACK_OPENER, SPRING_SEASON } from "@/components/HomeSpringTrackerSection";
import podcastLogo from "@/assets/podcast-logo.png";
import artApple from "@/assets/channel-mlb.jpg";
import artPrime from "@/assets/channel-espn.jpg";
import artPeacock from "@/assets/channel-msg.jpg";
import moves from "@/data/offseason-moves.json";
import "./phoneHome.css";

// The home page on phones, for visitors and members. Tablets, computers and TVs keep their own home page (pages/Index.tsx).

type Post = { id: string; title: string; slug: string; excerpt: string | null; featured_image_url: string | null; published_at: string | null; created_at: string };
type Stream = { id: string; title: string; description: string | null; thumbnail_url: string | null; status: string; scheduled_start: string | null };

const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

function usePosts() {
  return useQuery({
    queryKey: ["phone-home-articles"],
    staleTime: 2 * 60_000,
    queryFn: async () => ((await listPublishedArticles({ limit: 4, fields: "card" })) as unknown as Post[]).filter((p) => p?.slug && p.title),
  });
}

const StoryRow = ({ p }: { p: Post }) => (
  <Link to={`/blog/${p.slug}`} className="ph-row">
    <h3 className="ph-story line-clamp-4 flex-1">{p.title.trim()}</h3>
    {p.featured_image_url && (
      <span className="ph-pic h-[84px] w-[112px] rounded-[10px]"><FitImage src={p.featured_image_url} alt="" lazy /></span>
    )}
  </Link>
);

/** Games and countdown until the first one. Goes away by itself once Spring Training is over. */
function useSpring() {
  const { data: games = [] } = useSpringGames();
  const now = useNow();
  const next = games.find((g) => +new Date(g.date) > now - 4 * 3_600_000);
  const over = games.length > 0 ? !next : now > Date.UTC(SPRING_SEASON, 3, 5);
  const started = !!games[0] && +new Date(games[0].date) < now;
  const iso = next?.date ?? FALLBACK_OPENER;
  const text = next
    ? `Mets ${next.isHome ? "vs" : "at"} ${next.opponent}`
    : "Mets vs Miami Marlins";
  const when = `${fmt(iso, { weekday: "short", month: "short", day: "numeric" })}${next?.timeTBD ? "" : `, ${fmt(iso, { hour: "numeric", minute: "2-digit" })} ET`}`;
  return { over, started, days: daysUntil(iso, now), text, when, label: started ? "Next Spring Training game" : "First Spring Training game" };
}

function NewsletterByEmail() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();
  const { check, markSubmitted, reset, honeypotProps } = useBotGuard("newsletter");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const guard = check();
    if (!guard.ok) { toast({ title: "That didn't go through", description: guard.reason, variant: "destructive" }); return; }
    setBusy(true);
    try {
      // Goes to our own server, which adds the address to the Resend newsletter list.
      const res = await fetch("/api/join-fan-list", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim().toLowerCase(), name: "" }) });
      if (!res.ok) throw new Error(String(res.status));
      markSubmitted();
      toast({ title: "You're signed up", description: "Mets news is on its way to your email." });
      setEmail("");
      reset();
    } catch {
      toast({ title: "That didn't go through", description: "Please try again in a minute.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div data-guide="newsletter" className="ph-sec">
      <h2 className="ph-h2">Mets news by email</h2>
      <form data-guide="newsletter-form" onSubmit={submit} className="relative">
        <input {...honeypotProps} />
        <label htmlFor="ph-email" className="ph-dim my-2.5 block">Our newsletter, every week. Unsubscribe anytime.</label>
        <div className="flex gap-2">
          <input id="ph-email" data-guide="newsletter-email" className="ph-field" type="email" required autoComplete="email" placeholder="you@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button type="submit" data-guide="newsletter-subscribe" disabled={busy} className="ph-btn ph-blue">{busy ? "Sending" : "Sign up"}</button>
        </div>
      </form>
    </div>
  );
}

/** One line on what each plan is for. Names and prices come from Admin > Plans and Access. */
const PLAN_LINE: Record<PlanId, string> = {
  weekly: "Mets and MetsXMFanZone streams",
  premium: "Every stream, HD, 2 devices, TV app",
  annual: "Everything in Monthly, plus extras",
};

function PlanPicker() {
  const { config } = usePlansConfig();
  const navigate = useNavigate();
  const [pick, setPick] = useState<PlanId>(PLAN_IDS.find((id) => config[id].popular) ?? "premium");
  const join = () => {
    try { localStorage.setItem("pending_signup_plan", pick); } catch { /* private mode */ }
    navigate("/auth?mode=signup");
  };
  return (
    <div data-guide="plans" id="plans" className="ph-band">
      <h2 className="ph-h2 !mb-3.5">Pick your plan</h2>
      <div role="radiogroup" aria-label="Plans" className="flex flex-col gap-3">
        {PLAN_IDS.map((id) => {
          const p = config[id];
          return (
            <button key={id} type="button" role="radio" aria-checked={pick === id} onClick={() => setPick(id)} className="ph-plan">
              <span><b>{p.name}{p.popular ? ", most popular" : ""}</b><span className="ph-dim">{PLAN_LINE[id]}</span></span>
              <span className="shrink-0 text-right"><b className="!text-xl">{formatPrice(p.price)}</b><span className="ph-dim !text-sm">{p.period.replace("per ", "a ")}</span></span>
            </button>
          );
        })}
      </div>
      <button type="button" onClick={join} className="ph-btn ph-main mt-4 w-full">Join {config[pick].name}</button>
      <div className="mt-2 flex justify-center"><Link to="/pricing" className="ph-more">Compare everything in each plan</Link></div>
    </div>
  );
}

function LatestMoves() {
  const [all, setAll] = useState(false);
  const every = useMemo(
    () => moves.groups.flatMap((g) => g.moves.map((m) => ({ ...m, group: g.label }))).sort((a, b) => b.date.localeCompare(a.date)),
    [],
  );
  const latest = all ? every : every.slice(0, 3);
  return (
    <div data-guide="offseason-tracker" className="ph-sec">
      <div className="ph-head"><h2 className="ph-h2">Offseason tracker</h2><button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="ph-more">{all ? "Show less" : `All ${every.length} moves`}</button></div>
      {latest.map((m) => (
        <Link key={`${m.group}-${m.slug}`} to={`/blog/${m.slug}`} className="ph-row !block">
          <span className="flex items-baseline justify-between gap-3"><b className="text-[17px]">{m.player}</b><span className="ph-date shrink-0">{shortDate(`${m.date}T12:00:00`)}</span></span>
          <span className="ph-dim block">{all ? `${m.group}. ` : ""}{m.detail}</span>
        </Link>
      ))}
    </div>
  );
}

/** Where to find our shows. YouTube first (full width), then the other accounts two by two. */
function ShowsOnSocial() {
  const links = [...METSXMFANZONE_SOCIALS].sort((a, b) => Number(b.name === "YouTube") - Number(a.name === "YouTube"));
  return (
    <div data-guide="social-links" className="ph-sec">
      <h2 className="ph-h2">Get our shows on social</h2>
      <p className="ph-dim mb-3 mt-1.5">Follow us for live shows, clips and replays.</p>
      <div className="ph-two">
        {links.map(({ name, url, Icon, tile }, i) => (
          <a key={name} href={url} target="_blank" rel="noopener noreferrer" aria-label={`MetsXMFanZone on ${name}`}
            className={`flex min-h-[56px] items-center gap-3 rounded-[14px] px-4 text-[17px] font-bold text-white ${tile} ${i === 0 ? "col-span-2 justify-center" : ""}`}>
            <Icon className="h-6 w-6 shrink-0" /> {name}
          </a>
        ))}
      </div>
    </div>
  );
}

export function PhoneVisitorHome() {
  const { data: posts = [] } = usePosts();
  const { isLive } = usePodcastLive();
  const radio = useRadioStatus();
  const spring = useSpring();
  const [lead, ...rest] = posts;
  return (
    <main className="ph relative z-10">
      <div data-guide="home-hero"><LightsOn variant="home" countdown={false} /></div>
      {!spring.over && (
        <div data-guide="spring-training" className="mx-4 mt-3 flex items-center justify-between gap-4 pb-4">
          <div><b className="block">{spring.label}</b><span className="ph-dim">{spring.text}, {spring.when}</span></div>
          <div className="shrink-0 text-center"><span className="block font-display text-[38px] leading-none">{spring.days}</span><span className="text-sm font-semibold text-[#c3d0e0]">{spring.days === 1 ? "day" : "days"}</span></div>
        </div>
      )}
      <HolidayRibbon />
      {(isLive || radio.live) && <div data-guide="podcast" className="px-4"><PodcastLivePlayer showPageLink /></div>}

      {lead && (
        <div data-guide="blog" className="ph-sec">
          <div className="ph-head"><h2 className="ph-h2">Latest articles</h2><Link to="/blog" className="ph-more">See all</Link></div>
          <Link to={`/blog/${lead.slug}`} className="ph-lead-wrap block pb-3.5">
            {lead.featured_image_url && <span className="ph-pic mb-3 block aspect-video w-full rounded-[14px]"><FitImage src={lead.featured_image_url} alt="" /></span>}
            <h3 className="ph-story ph-lead">{lead.title.trim()}</h3>
            <span className="ph-date mt-1.5 block">{shortDate(lead.published_at || lead.created_at)}</span>
          </Link>
          {rest.slice(0, 2).map((p) => <StoryRow key={p.id} p={p} />)}
        </div>
      )}

      {isGameDayPreview() && <><div data-guide="lineup-row"><HomeLineupRow todayOnly /><HomePicksRow /></div><GameDayPreviewBar /></>}
      <div data-guide="game-series" className="mt-6"><LazySection fallback={<div className="h-64" />}><RegularSeasonSeriesSection title="Game Series" /></LazySection></div>
      <div data-guide="gear" className="px-4 py-3"><MemberGearSection everyone title="MetsXMFanZone Merch" /></div>
      <LatestMoves />
      <PlanPicker />
      <ShowsOnSocial />
      <NewsletterByEmail />
      <div className="h-6" />
    </main>
  );
}

const PREMIUM = [
  { title: "Apple TV", to: "/apple-tv", art: artApple, re: /apple tv|mlb network/i },
  { title: "Prime Video", to: "/prime-video", art: artPrime, re: /prime video|espn/i },
  { title: "Peacock", to: "/peacock", art: artPeacock, re: /peacock|\bmsg\b/i },
];
const isNetwork = (t: string) => PREMIUM.some((p) => p.re.test(t)) || /\bsny\b|pix ?11/i.test(t);

export function PhoneMemberHome() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { tier, isAdmin } = useSubscription();
  const { data: posts = [], isLoading } = usePosts();
  const { isOnAir, restLabel } = useOnAir();
  const { live: podcast, isLive: podcastLive } = usePodcastLive();
  const radio = useRadioStatus();
  const spring = useSpring();
  const { permission, isSubscribed, requestPermission } = useNotifications();
  const [asking, setAsking] = useState(false);
  const reminderOn = permission === "granted" && isSubscribed;

  const { data: streams = [] } = useQuery({
    queryKey: ["phone-home-streams"],
    staleTime: 30_000,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data } = await supabase.from("live_streams").select("id, title, description, thumbnail_url, status, scheduled_start").eq("published", true).eq("status", "live").limit(50);
      return (data || []) as unknown as Stream[];
    },
  });

  // What takes over the top of the page: one of our own shows or a game first, then a network channel, then the podcast.
  const onAir = streams.filter((s) => isOnAir(s.id));
  const show = onAir.find((s) => !isNetwork(s.title)) ?? onAir[0];
  const radioOn = podcastLive || radio.live;
  const showLink = show ? (/metsxmfanzone/i.test(show.title) ? "/metsxmfanzone" : PREMIUM.find((p) => p.re.test(show.title))?.to ?? `/live/${show.id}`) : "/podcast";
  const liveTop = !!show || radioOn;

  const [lead] = posts;
  const more = liveTop ? posts.slice(0, 3) : posts.slice(1, 4);

  const remind = async () => {
    if (reminderOn) { toast({ title: "Reminders are on", description: "You'll get an alert when we go live." }); return; }
    setAsking(true);
    const ok = await requestPermission().catch(() => false);
    setAsking(false);
    toast(ok
      ? { title: "Reminder set", description: "You'll get an alert when we go live." }
      : { title: "Alerts are off on this phone", description: "Turn on notifications for this site in your phone settings." });
  };

  const allPremium = isAdmin || tier !== "weekly";

  return (
    <main className="ph relative z-10">
      <div data-guide="home-hero" className="pt-[78px]">
        {liveTop ? (
          <>
            <div className="ph-pic h-[clamp(210px,62vw,270px)] w-full">
              {show?.thumbnail_url ? <FitImage src={show.thumbnail_url} alt="" /> : <img src={podcastLogo} alt="" className="absolute inset-0 m-auto h-[70%] w-auto object-contain" />}
              <span className="ph-tag absolute left-4 top-4"><i className="animate-pulse motion-reduce:animate-none" />LIVE NOW</span>
            </div>
            <div className="px-4 pt-4">
              <h1 className="ph-story">{show?.title.trim() || podcast?.title || radio.title || "MetsXMFanZone Podcast"}</h1>
              {(show ? show.description : podcast?.description || radio.description) && (
                <p className="mt-2 line-clamp-3 text-[17px] text-[#c3d0e0]">{show ? show.description : podcast?.description || radio.description}</p>
              )}
              <Link to={showLink} data-guide="hero-watch" className="ph-btn ph-main mt-4 !min-h-[60px] !text-xl"><Play className="h-5 w-5 fill-current" />{show ? "Watch live" : "Listen live"}</Link>
              {show && radioOn && <Link to="/podcast" className="ph-btn ph-line mt-2.5">Just listen</Link>}
            </div>
          </>
        ) : lead ? (
          <>
            <Link to={`/blog/${lead.slug}`} tabIndex={-1} aria-hidden="true" className="ph-pic block h-[clamp(210px,62vw,270px)] w-full">
              {lead.featured_image_url && <FitImage src={lead.featured_image_url} alt="" />}
            </Link>
            <div className="px-4 pt-4">
              <h1 className="ph-story">{lead.title.trim()}</h1>
              {lead.excerpt && <p className="mt-2.5 line-clamp-3 text-[#c3d0e0]">{lead.excerpt}</p>}
              <div className="ph-two mt-4">
                <Link to={`/blog/${lead.slug}`} className="ph-btn ph-main">Read article</Link>
                <Link to="/metsxmfanzone" data-guide="hero-watch" className="ph-btn ph-line">Watch</Link>
              </div>
            </div>
          </>
        ) : isLoading ? (
          <div className="h-[460px] animate-pulse bg-[#0c1a2c]" aria-busy="true" />
        ) : (
          <div className="px-4"><h1 className="ph-story">MetsXMFanZone</h1><Link to="/metsxmfanzone" data-guide="hero-watch" className="ph-btn ph-main mt-4">Watch</Link></div>
        )}
      </div>

      <div className="mt-5"><HolidayRibbon /></div>
      <div className="px-4 pt-3"><ServiceFeedbackCard /></div>

      {/* More than one stream running: list them all. A single one is already at the top of the page. */}
      {onAir.filter((s) => !isNetwork(s.title)).length > 1 && <div data-guide="live-streams"><LiveStreamsSection /></div>}

      {more.length > 0 && (
        <div data-guide="blog" className="ph-sec">
          <div className="ph-head"><h2 className="ph-h2">{liveTop ? "Latest articles" : "More articles"}</h2><Link to="/blog" className="ph-more">See all</Link></div>
          {more.map((p) => <StoryRow key={p.id} p={p} />)}
        </div>
      )}

      <div data-guide="lineup-row"><HomeLineupRow todayOnly /><HomePicksRow /></div>
      <GameDayPreviewBar />

      {!spring.over && (
        <div data-guide="spring-training" className="ph-band">
          <div className="flex items-center justify-between gap-4">
            <div><h2 className="ph-h2">Spring Training</h2><p className="mt-2 text-[#d3dfee]">{spring.started ? "Next game" : "First game"}: {spring.text}<br />{spring.when}</p></div>
            {spring.days > 0
              ? <div className="shrink-0 text-center"><span className="block font-display text-[62px] leading-[.9]">{spring.days}</span><span className="text-sm font-bold text-[#d3dfee]">{spring.days === 1 ? "day to go" : "days to go"}</span></div>
              : <span className="shrink-0 font-display text-[32px] leading-none">Today</span>}
          </div>
          <div className="ph-two mt-4">
            <button type="button" data-guide="hero-reminder" onClick={remind} disabled={asking} className="ph-btn ph-blue">{reminderOn ? "Reminder on" : "Remind me"}</button>
            <Link to="/spring-training-live" data-guide="spring-watch-live" className="ph-btn ph-line">Spring games</Link>
          </div>
        </div>
      )}

      <div data-guide="related-streams" className="ph-sec">
        <h2 className="ph-h2 !mb-1.5">{allPremium ? "Included in your plan" : "Premium games"}</h2>
        {!allPremium && <p className="ph-dim mb-1">These come with Monthly and Yearly.</p>}
        {PREMIUM.map((p) => {
          const found = streams.filter((s) => p.re.test(s.title));
          const live = found.find((s) => isOnAir(s.id));
          return (
            <Link key={p.to} to={p.to} className="ph-list">
              <span className="flex min-w-0 items-center gap-3">
                {/* The picture set on the stream in admin; our own artwork if there is none */}
                <span className="ph-pic h-[42px] w-[74px] rounded-lg">
                  <img src={found.find((s) => s.thumbnail_url)?.thumbnail_url || p.art} alt="" className="h-full w-full object-cover" onError={(e) => { if (!e.currentTarget.src.endsWith(p.art)) e.currentTarget.src = p.art; }} />
                </span>
                {p.title}
              </span>
              {live ? <span className="ph-tag !text-sm">LIVE</span> : <span className="ph-dim font-semibold">{found[0] ? restLabel(found[0].id) : "Mets game events"}</span>}
            </Link>
          );
        })}
      </div>

      {!radioOn || show ? (
        <Link to="/podcast" data-guide="podcast" className="mx-4 mt-6 flex items-center gap-4 rounded-2xl bg-[#10233c] p-[18px]">
          <img src={podcastLogo} alt="" className="h-auto w-[84px] shrink-0" />
          <span><span className="block font-display text-[26px] leading-none">The podcast</span><span className="ph-dim mt-1 block">{radioOn ? "On the air right now" : "Live Monday, Wednesday and Friday"}</span><span className="mt-2 block font-bold text-[#ff8a52]">{radioOn ? "Listen live" : "Go to the podcast"}</span></span>
        </Link>
      ) : null}

      <div data-guide="game-series" className="mt-6"><LazySection fallback={<div className="h-64" />}><RegularSeasonSeriesSection title="Game Series" /></LazySection></div>
      <div data-guide="member-videos"><MemberVideoSections /></div>
      <div data-guide="gear" className="px-4 py-3"><MemberGearSection /></div>
      <NewsletterByEmail />
      <div className="h-6" />
    </main>
  );
}
