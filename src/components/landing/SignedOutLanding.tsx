import { Link } from "react-router-dom";
import { usePlansConfig, formatPrice } from "@/lib/plansConfig";
import type { CSSProperties, ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { sectionStyle, useFrontPageStyles, type SectionStyle } from "@/lib/frontPageSections";
import { HolidayRibbon } from "@/components/HolidayRibbon";
import metsLogo from "@/assets/metsxmfanzone-logo.png";
import PlansSection from "@/components/landing/PlansSection";
import LatestPostsSection from "@/components/landing/LatestPostsSection";
import HomeSpringTrackerSection from "@/components/HomeSpringTrackerSection";

// Front page for visitors who are not signed in: what members get, the plans, and why to trust us.


const FEATURES = [
  { title: "Live games and channels", text: "MetsXMFanZone TV around the clock, plus game-day streams and sports channels.", d: "M2 5h20v13H2zM10 9l5 2.5-5 2.5z" },
  { title: "Full game replays", text: "Missed the game? Watch it from the first pitch whenever you want.", d: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" },
  { title: "The podcast and Game Day Live", text: "Watch the show live when we go on air, or listen to the latest episodes anytime.", d: "M9 2h6v12H9zM5 10a7 7 0 0 0 14 0M12 17v5" },
  { title: "The fan community", text: "Talk the game with other Mets fans who care as much as you do.", d: "M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M15 14.5c2.8 0 6 1.6 6 5M17 11.5a2.5 2.5 0 1 0 0-5" },
];

const TRUST = [
  { title: "Secure PayPal billing", text: "You pay through PayPal. We never see or store your card." },
  { title: "Cancel anytime", text: "Stop your plan from your Account. No contracts." },
  { title: "Run by Mets fans", text: "An independent fan site, built and hosted by fans since 2024." },
  { title: "Real help", text: "Questions? A real person answers through our Help Center." },
];

const FAQ = [
  { q: "What do I get as a member?", a: "Live streams, full replays, highlights, the podcast, exclusive content and the phone and TV apps." },
  { q: "How do I pay?", a: "Through PayPal, which takes credit cards, debit cards and PayPal balance." },
  { q: "Can I cancel?", a: "Yes, anytime from your Account. You keep access until the end of the period you paid for." },
  { q: "Can I watch on my TV?", a: "Yes. Members get our TV app for Fire TV, Android TV and Google TV." },
];

// Real pictures for the previews: the MetsXMFanZone TV channel picture and the latest stories.
function useLandingMedia() {
  return useQuery({
    queryKey: ["landing-media"],
    queryFn: async () => {
      const [{ data: streams }, { data: stories }] = await Promise.all([
        supabase.from("live_streams_public").select("title, thumbnail_url").ilike("title", "%metsxmfanzone%").not("thumbnail_url", "is", null).limit(1),
        supabase.from("stories").select("id, title, media_type, media_url, thumbnail_url").eq("published", true).neq("media_type", "text").order("created_at", { ascending: false }).limit(4),
      ]);
      const toUrl = (v: string | null | undefined) => {
        if (!v) return null;
        if (v.startsWith("http")) return v;
        return supabase.storage.from("stories").getPublicUrl(v.split("/stories/")[1] || v).data.publicUrl;
      };
      return {
        tv: (streams?.[0]?.thumbnail_url as string | undefined) ?? null,
        stories: (stories || [])
          .map((s) => ({ id: s.id as string, title: s.title as string, img: toUrl(s.media_type === "video" ? s.thumbnail_url : s.thumbnail_url || s.media_url) }))
          .filter((s) => !!s.img),
      };
    },
    staleTime: 10 * 60_000,
  });
}


function Section({
  id,
  bg,
  className = "",
  base,
  children,
}: {
  id?: string;
  bg?: SectionStyle;
  className?: string;
  base?: CSSProperties;
  children: ReactNode;
}) {
  const style = sectionStyle(bg, base);
  return (
    <section id={id} className={`relative overflow-hidden ${className}`} style={style}>
      {children}
    </section>
  );
}

// The admin's TV video: muted loop over the picture. The picture (the box's background) shows
// while it loads, and on phones that block autoplay.
const TvVideo = ({ src }: { src: string }) => (
  <video
    src={src}
    autoPlay
    muted
    loop
    playsInline
    preload="metadata"
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 h-full w-full object-cover"
  />
);

const Eyebrow = ({ children, light }: { children: ReactNode; light?: boolean }) => (
  <p className={`text-sm font-bold uppercase tracking-[0.14em] ${light ? "text-[#ffb48f]" : "text-[#ff7a3d]"}`}>{children}</p>
);
const H2 = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <h2 className={`font-display text-[clamp(32px,4vw,48px)] uppercase leading-none text-white ${className}`}>{children}</h2>
);

const LANDING_WALLPAPER = "/images/landing-wallpaper.jpg";

export default function SignedOutLanding() {
  const { config: plansCfg } = usePlansConfig();
  const { data: bgs = {} } = useFrontPageStyles();
  const { data: media } = useLandingMedia();
  // The TV picture chosen in the admin, otherwise the MetsXMFanZone fan wallpaper (never a stream thumbnail).
  const tvPicture = bgs.tv?.image || LANDING_WALLPAPER;
  const tvVideo = bgs.tv?.video || null;
  const tvPictureStyle: CSSProperties | undefined = tvPicture
    ? { backgroundImage: `url("${tvPicture.replace(/"/g, "%22")}")`, backgroundSize: "cover", backgroundPosition: "center" }
    : undefined;

  return (
    <div className="bg-[#07101f] text-[#f2f5fa]">
      {/* Hero */}
      <Section
        bg={bgs.hero}
        className="px-4 pt-24 sm:px-6 sm:pt-28"
        base={{
          background:
            "radial-gradient(60% 80% at 85% 20%, rgba(255,89,16,0.22), transparent 60%), radial-gradient(50% 70% at 0% 100%, rgba(30,80,160,0.35), transparent 60%), repeating-linear-gradient(90deg, rgba(255,255,255,0.035) 0 2px, transparent 2px 44px), #07101f",
        }}
      >
        <svg aria-hidden="true" viewBox="0 0 200 200" className="pointer-events-none absolute -bottom-48 -right-40 h-[520px] w-[520px] opacity-[0.14]">
          <circle cx="100" cy="100" r="96" fill="#f2f5fa" />
          <path d="M38 30 C70 70 70 130 38 170" fill="none" stroke="#e11d48" strokeWidth="4" strokeDasharray="7 6" />
          <path d="M162 30 C130 70 130 130 162 170" fill="none" stroke="#e11d48" strokeWidth="4" strokeDasharray="7 6" />
        </svg>
        {/* Netflix-style backdrop: the TV channel picture or video fills the hero, fading into the page */}
        {(tvPicture || tvVideo) && (
          <div className="absolute inset-0" style={tvPictureStyle}>
            {tvVideo && <TvVideo src={tvVideo} />}
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#07101f]/90 via-[#07101f]/55 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#07101f] to-transparent" />

        <div className="relative mx-auto flex min-h-[clamp(520px,calc(100svh-9rem),820px)] max-w-[1400px] flex-col justify-center gap-5 pb-24">
          <span className="inline-flex items-center gap-2 self-start rounded-full bg-[#e11d48]/20 px-3.5 py-1.5 text-sm font-bold uppercase tracking-wider text-[#ff8fa3]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#e11d48]" /> Live every game day
          </span>
          <h1 className="max-w-[min(56rem,90%)] text-balance font-display text-[clamp(2.75rem,6.4vw,6.5rem)] uppercase leading-[0.95] text-white drop-shadow-lg">
            Every Mets game. Every moment. With the fans.
          </h1>
          <p className="hero-description max-w-[min(40rem,90%)] text-[clamp(1.05rem,1.4vw,1.4rem)] leading-relaxed text-[#dbe4f1] drop-shadow">
            Live games and our own MetsXMFanZone TV channel, full replays, highlights, the podcast and daily Mets news. On your phone, computer and TV.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/auth?mode=signup" className="inline-flex min-h-[56px] items-center rounded-md bg-[#ff5910] px-8 text-[18px] font-bold text-white hover:opacity-90">
              Join from {formatPrice(plansCfg.weekly.price)} a week
            </Link>
            <a href="#what" className="inline-flex min-h-[56px] items-center rounded-md bg-white/15 px-7 text-[18px] font-semibold text-white backdrop-blur-sm hover:bg-white/25">
              See what's included
            </a>
          </div>
          <p className="text-base text-[#dbe4f1]">
            Already a member?{" "}
            <Link to="/auth?mode=login" className="font-bold text-[#ff7a3d] hover:underline">
              Sign in
            </Link>
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#c4cfdf]">
            <span>✓ Secure PayPal checkout</span>
            <span>✓ Cancel anytime</span>
            <span>✓ Phone, computer and TV</span>
          </div>
        </div>

        {/* Channel row along the bottom of the hero */}
        <div className="absolute inset-x-4 bottom-6 mx-auto flex max-w-[1400px] flex-wrap items-center gap-3 sm:inset-x-6">
          <img src={metsLogo} alt="" className="h-9 w-auto" />
          <span className="rounded-full bg-[#e11d48] px-2.5 py-0.5 text-[11px] font-extrabold">LIVE</span>
          {["MetsXMFanZone", "Apple TV", "Prime Video", "Peacock"].map((c, i) => (
            <span key={c} className={`rounded-md bg-black/55 px-3 py-1.5 text-sm font-semibold backdrop-blur-sm ${i === 0 ? "outline outline-2 outline-white" : ""}`}>{c}</span>
          ))}
        </div>
      </Section>

      <HolidayRibbon />

      {/* Fans + podcast */}
      <Section
        bg={bgs.fans}
        className="border-y-4 border-[#ff5910] px-4 py-11 sm:px-6"
        base={{ background: "linear-gradient(90deg, #002d72 0%, #0b1f4a 55%, #07101f 100%)" }}
      >
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-7">
          <div className="min-w-0 flex-[1_1_420px]">
            <Eyebrow light>By fans, for fans</Eyebrow>
            <H2 className="mb-2.5 mt-1.5">We bleed orange and blue</H2>
            <p className="text-lg leading-relaxed text-[#d4dceb]">
              MetsXMFanZone is run by lifelong Mets fans. We celebrate the wins, sweat the losses and talk about every game with you, live.
            </p>
          </div>
          <div className="grid min-w-0 flex-[1_1_420px] grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-white/[0.08] p-4">
              <p className="text-[13px] font-bold uppercase tracking-wider text-[#ffb48f]">Watch the podcast live</p>
              <p className="mt-1 font-display text-3xl uppercase">MetsXMFanZone Radio</p>
              <p className="text-sm text-[#c4cfdf]">Live every morning 6:30–8:30 AM ET, plus the Afternoon Hour at 5:30 PM ET</p>
            </div>
            <div className="rounded-2xl bg-white/[0.08] p-4">
              <p className="text-[13px] font-bold uppercase tracking-wider text-[#ffb48f]">Listen anytime</p>
              <p className="mt-1 font-display text-3xl uppercase">Latest episodes</p>
              <p className="text-sm text-[#c4cfdf]">New episodes on the site and apps</p>
            </div>
          </div>
        </div>
      </Section>

      {/* What you get */}
      <Section id="what" bg={bgs.features} className="px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-[1240px]">
          <Eyebrow>What you get</Eyebrow>
          <H2 className="mb-7 mt-1.5">Everything a Mets fan needs, in one place</H2>
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(260px,1fr))]">
            {FEATURES.map((f) => (
              <div key={f.title} className="flex flex-col gap-2 rounded-2xl border border-white/[0.08] bg-[#0d1a2e] p-5">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ff7a3d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={f.d} />
                </svg>
                <h3 className="text-[21px] font-bold text-white">{f.title}</h3>
                <p className="leading-relaxed text-[#b6c3d6]">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </Section>

      {/* A look inside */}
      <Section bg={bgs.inside} className="px-4 pb-16 sm:px-6">
        <div className="mx-auto max-w-[1240px]">
          <Eyebrow>A look inside</Eyebrow>
          <H2 className="mb-2 mt-1.5">Your members home</H2>
          <p className="mb-5 text-[17px] text-[#b6c3d6]">This is what you see after you join — live streams, full replays, the podcast, and the fan community, all in one place on your phone, computer, or TV.</p>
          <div className="relative overflow-hidden rounded-[22px] border border-white/10 bg-[#0a1424] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <img src={metsLogo} alt="" className="h-8 w-auto" />
                <span className="font-bold">Welcome back</span>
              </div>
              <div className="flex gap-2 text-[13px]">
                <span className="rounded-full bg-[#ff5910] px-3 py-1.5 font-bold">Home</span>
                <span className="rounded-full bg-[#13233d] px-3 py-1.5">Live</span>
                <span className="rounded-full bg-[#13233d] px-3 py-1.5">Highlights</span>
                <span className="hidden rounded-full bg-[#13233d] px-3 py-1.5 sm:inline">Podcast</span>
              </div>
            </div>
            <div
              className="relative flex min-h-[200px] flex-col justify-end gap-2 overflow-hidden rounded-2xl bg-[radial-gradient(80%_120%_at_85%_10%,rgba(255,89,16,0.35),transparent_60%),linear-gradient(120deg,#0d2a5c,#0a1d3d_60%,#07101f)] p-6 sm:min-h-[240px]"
              style={tvPictureStyle}
            >
              {tvVideo && <TvVideo src={tvVideo} />}
              {(tvPicture || tvVideo) && <div className="absolute inset-0 bg-gradient-to-r from-[#07101f]/85 via-[#07101f]/40 to-transparent" />}
              <span className="relative self-start rounded-full bg-[#e11d48] px-3 py-0.5 text-xs font-extrabold">LIVE NOW</span>
              <p className="relative font-display text-[34px] uppercase leading-none">MetsXMFanZone TV</p>
              <span className="relative self-start rounded-full bg-white px-4 py-2 text-sm font-bold text-[#07101f]">Watch live</span>
            </div>
            <p className="mb-2 mt-4 font-semibold">Stories</p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {(media?.stories?.length ? media.stories : [0, 1, 2, 3].map((i) => ({ id: String(i), title: "", img: null as string | null }))).map((s, i) => (
                <div key={s.id} className={`relative aspect-video overflow-hidden rounded-xl ${i % 2 ? "bg-gradient-to-br from-[#3a1d10] to-[#13233d]" : "bg-gradient-to-br from-[#1b3d6b] to-[#13233d]"}`}>
                  {s.img && <img src={s.img} alt="" loading="lazy" className="h-full w-full object-cover" />}
                  {s.title && (
                    <span className="absolute inset-x-0 bottom-0 line-clamp-1 bg-gradient-to-t from-black/80 to-transparent px-2 pb-1.5 pt-4 text-[12px] font-semibold">{s.title}</span>
                  )}
                </div>
              ))}
            </div>
            <div className="absolute inset-x-0 bottom-0 flex h-32 items-end justify-center bg-gradient-to-t from-[#07101f] from-15% to-transparent pb-5">
              <a href="#plans" className="inline-flex min-h-[48px] items-center rounded-full bg-[#ff5910] px-6 font-bold text-white hover:opacity-90">
                Unlock it all
              </a>
            </div>
          </div>
        </div>
      </Section>

      {/* Watch anywhere */}
      <Section bg={bgs.devices} className="px-4 py-14 sm:px-6" base={{ backgroundColor: "#0b1729" }}>
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-8">
          <div className="min-w-0 flex-[1_1_380px]">
            <Eyebrow>Watch anywhere</Eyebrow>
            <H2 className="mb-3 mt-1.5">One account. Every screen.</H2>
            <p className="text-lg leading-relaxed text-[#b6c3d6]">
              Members get our Android app and our TV app for Fire TV, Android TV and Google TV. Or just open the website on any computer, iPhone or tablet.
            </p>
          </div>
          <div className="grid min-w-0 flex-[1_1_520px] gap-3 text-center [grid-template-columns:repeat(auto-fit,minmax(150px,1fr))]">
            {[
              ["TV", "Fire TV · Android TV · Google TV"],
              ["Phone and tablet", "Android app · iPhone home screen"],
              ["Computer", "Any web browser"],
            ].map(([t, s]) => (
              <div key={t} className="rounded-2xl bg-[#13233d] px-3 py-5">
                <p className="text-lg font-bold">{t}</p>
                <p className="text-sm text-[#a9b7cb]">{s}</p>
              </div>
            ))}
          </div>
        </div>
      </Section>

      {/* Spring Training (Mets Tracker removed) */}
      <HomeSpringTrackerSection />

      {/* Latest blog posts */}
      <LatestPostsSection />

      {/* Plans */}
      <PlansSection bg={bgs.plans} />

      {/* Trust */}
      <Section bg={bgs.trust} className="px-4 py-14 sm:px-6" base={{ backgroundColor: "#0b1729" }}>
        <div className="mx-auto max-w-[1240px]">
          <H2 className="mb-6 text-center">Why fans trust us</H2>
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]">
            {TRUST.map((t) => (
              <div key={t.title} className="rounded-2xl bg-[#13233d] p-5">
                <h3 className="mb-1.5 text-lg font-bold text-white">{t.title}</h3>
                <p className="leading-relaxed text-[#b6c3d6]">{t.text}</p>
              </div>
            ))}
          </div>
        </div>
      </Section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-[1100px] px-4 py-14 sm:px-6 md:py-20">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:gap-14">
          <div className="text-center lg:sticky lg:top-24 lg:self-start lg:text-left">
            <p className="text-xs font-bold tracking-[0.18em] text-[#ff8a57] sm:text-[13px]">FAQ</p>
            <H2 className="mt-2">Got questions?</H2>
            <p className="mx-auto mt-3 max-w-[420px] text-base leading-relaxed text-[#b6c3d6] lg:mx-0">
              Quick answers about watching, plans and devices. Need more?{" "}
              <Link to="/help-center" className="font-bold text-[#ff7a3d] hover:underline">
                Visit the Help Center
              </Link>
              .
            </p>
          </div>
          <div className="flex flex-col gap-3">
            {FAQ.map((f) => (
              <details
                key={f.q}
                className="group overflow-hidden rounded-2xl border border-white/10 bg-[#0d1a2e] transition-colors open:border-[#ff5910]/60 open:bg-[#102340] hover:border-white/25"
              >
                <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-4 px-4 py-4 text-left sm:px-6 [&::-webkit-details-marker]:hidden">
                  <span className="text-[16px] font-bold leading-snug text-white sm:text-[18px]">{f.q}</span>
                  <span
                    aria-hidden="true"
                    className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-all group-open:rotate-45 group-open:bg-[#ff5910]"
                  >
                    <span className="absolute h-[2px] w-3.5 rounded bg-current" />
                    <span className="absolute h-3.5 w-[2px] rounded bg-current" />
                  </span>
                </summary>
                <p className="border-t border-white/10 px-4 pb-5 pt-4 text-[15px] leading-relaxed text-[#c4cfdf] sm:px-6 sm:text-base">
                  {f.a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
