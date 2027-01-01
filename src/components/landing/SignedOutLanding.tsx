import { Link } from "react-router-dom";
import type { CSSProperties, ReactNode } from "react";
import { sectionStyle, useFrontPageStyles, type SectionStyle } from "@/lib/frontPageSections";
import { HolidayRibbon } from "@/components/HolidayRibbon";
import MemberVideoSections from "@/components/podcast/MemberVideoSections";
import LightsOn from "@/components/landing/LightsOn";
import PlansSection from "@/components/landing/PlansSection";
import LatestPostsSection from "@/components/landing/LatestPostsSection";
import HomeSpringTrackerSection from "@/components/HomeSpringTrackerSection";

// Front page for visitors who are not signed in: what members get, the plans, and why to trust us.


const FEATURES = [
  { title: "Live games and channels", text: "MetsXMFanZone TV around the clock, plus game-day streams and sports channels.", d: "M2 5h20v13H2zM10 9l5 2.5-5 2.5z" },
  { title: "Full game replays", text: "Missed the game? Watch it from the first pitch whenever you want.", d: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" },
  { title: "The podcast and Game Day Live", text: "Watch the show live when we go on air, or listen to the latest episodes anytime.", d: "M9 2h6v12H9zM5 10a7 7 0 0 0 14 0M12 17v5" },
  { title: "The MetsXMFanZone community", text: "Talk the game with MetsXMFanZone members who care as much as you do.", d: "M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M15 14.5c2.8 0 6 1.6 6 5M17 11.5a2.5 2.5 0 1 0 0-5" },
];

const FAQ = [
  { q: "What do I get as a member?", a: "Live streams, full replays, highlights, the podcast, exclusive content and the phone and TV apps." },
  { q: "How do I pay?", a: "Through PayPal, which takes credit cards, debit cards and PayPal balance." },
  { q: "Can I cancel?", a: "Yes, anytime from your Account. You keep access until the end of the period you paid for." },
  { q: "Can I watch on my TV?", a: "Yes. Members get our TV app for Fire TV, Android TV and Google TV." },
];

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

const Eyebrow = ({ children }: { children: ReactNode }) => (
  <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#ff7a3d]">{children}</p>
);
const H2 = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <h2 className={`font-display text-[clamp(32px,4vw,48px)] uppercase leading-none text-white ${className}`}>{children}</h2>
);

export default function SignedOutLanding() {
  const { data: bgs = {} } = useFrontPageStyles();
  return (
    <div className="bg-[#07101f] text-[#f2f5fa]">
      {/* The "Lights On" opening */}
      <LightsOn variant="home" />

      <HolidayRibbon />

      {/* Latest articles, right under the opening */}
      <LatestPostsSection />

      {/* What you get */}
      <Section id="what" bg={bgs.features} className="px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-[1240px]">
          <Eyebrow>What you get</Eyebrow>
          <H2 className="mb-7 mt-1.5">Everything MetsXMFanZone, in one place</H2>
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

      {/* Spring Training (Mets Tracker removed) */}
      <HomeSpringTrackerSection />

      {/* Plans */}
      <PlansSection bg={bgs.plans} />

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

      {/* Our YouTube; the gear and the newsletter follow right under it (pages/Index.tsx) */}
      <div data-guide="member-videos"><MemberVideoSections everyone /></div>
    </div>
  );
}
