import * as NavMenu from "@radix-ui/react-navigation-menu";
import { Link, useLocation } from "react-router-dom";
import { useUnseenGuideItems } from "@/components/MobileGuide";
import {
  ChevronDown,
  Tv,
  Radio,
  CalendarDays,
  Trophy,
  Target,
  Users,
  Newspaper,
  Landmark,
  MonitorPlay,
  ArrowRight,
  LayoutGrid,
  HelpCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import BrandIcon from "@/components/brand/BrandIcon";
import podcastLogo from "@/assets/podcast-logo.png";
import { useLiveNow } from "@/hooks/useLiveNow";
import LiveBadge from "@/components/LiveBadge";
import type { LucideIcon } from "lucide-react";

// Desktop (≥1024px) top navigation. Dropdowns open on hover, click or keyboard
// (Radix NavigationMenu), stay open while the pointer moves into them, and
// close on Escape or an outside click.

type Go = (path: string) => void;

type Entry = {
  label: string;
  hint: string;
  icon: LucideIcon;
  to: string;
  /** "protected" = must be logged in, "pro" = paid Mets plan, else a plain link */
  gate?: "protected" | "pro";
  membersOnly?: boolean;
};

const METS: Entry[] = [
  { label: "Schedule", hint: "Every game, date and time", icon: CalendarDays, to: "/mets-schedule-2027", gate: "protected" },
  { label: "Scores", hint: "Live and final scores", icon: Trophy, to: "/mets-scores" },
  { label: "Game Center", hint: "Lineups, players to watch, stats, highlights", icon: LayoutGrid, to: "/game-center" },
  { label: "Picks", hint: "Anthony's predictions, lineup and podcast review", icon: Target, to: "/picks" },
  { label: "Roster", hint: "Players and stats", icon: Users, to: "/mets-roster", membersOnly: true },
  { label: "Game Recaps", hint: "Breakdowns of every game", icon: Newspaper, to: "/mets-game-recaps" },
  { label: "Mets History", hint: "Moments and legends", icon: Landmark, to: "/mets-history" },
];

const METS_PATHS = ["/mets-schedule-2027", "/mets-scores", "/game-center", "/picks", "/mets-roster", "/video-gallery", "/mets-game-recaps", "/mets-history", "/player/"];

const pill =
  "inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full px-2 text-[14px] lg:px-2.5 xl:px-3 2xl:px-3.5 font-bold text-foreground/85 outline-none transition-colors hover:bg-white/[0.07] hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/70 data-[state=open]:bg-white/[0.07] data-[state=open]:text-foreground";
const activePill = "text-primary hover:text-primary data-[state=open]:text-primary";

const panel =
  "absolute left-1/2 top-full z-50 pt-2.5 data-[motion^=from-]:animate-in data-[motion^=to-]:animate-out data-[motion^=from-]:fade-in data-[motion^=to-]:fade-out data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95";
const card =
  "-translate-x-1/2 overflow-hidden rounded-2xl border border-white/10 bg-card/95 p-2 shadow-2xl shadow-black/50 ring-1 ring-black/20 backdrop-blur-xl";

function Row({ e, onGo }: { e: Entry; onGo: (e: Entry) => void }) {
  const Icon = e.icon;
  const body = (
    <>
      <BrandIcon icon={Icon} size={38} className="transition-transform group-hover:scale-105" />
      <span className="min-w-0 text-left">
        <span className="block text-[14px] font-semibold leading-tight text-foreground">{e.label}</span>
        <span className="block truncate text-[12px] leading-snug text-muted-foreground">{e.hint}</span>
      </span>
    </>
  );
  const cls =
    "group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 outline-none transition-colors hover:bg-white/[0.06] focus-visible:bg-white/[0.06]";
  return (
    <NavMenu.Link asChild>
      {e.gate ? (
        <button type="button" className={cls} onClick={() => onGo(e)}>
          {body}
        </button>
      ) : (
        <Link to={e.to} className={cls}>
          {body}
        </Link>
      )}
    </NavMenu.Link>
  );
}

function TopLink({ to, children, onClick, className }: { to: string; children: React.ReactNode; onClick?: () => void; className?: string }) {
  const { pathname } = useLocation();
  const active = to === "/" ? pathname === "/" : pathname.startsWith(to) || (to === "/blog" && pathname === "/newspaper");
  return (
    <NavMenu.Item className={className}>
      <NavMenu.Link asChild active={active}>
        {onClick ? (
          <button type="button" data-guide={`nav-${to.replace("/", "") || "home"}`} onClick={onClick} className={cn(pill, active && activePill)}>
            {children}
          </button>
        ) : (
          <Link to={to} data-guide={`nav-${to.replace("/", "") || "home"}`} className={cn(pill, active && activePill)}>
            {children}
          </Link>
        )}
      </NavMenu.Link>
    </NavMenu.Item>
  );
}

export default function DesktopNavMenu({
  isLoggedIn,
  goProtected,
  goPro,
  onTVMode,
}: {
  isLoggedIn: boolean;
  goProtected: Go;
  goPro: Go;
  /** Provided only for signed-in paid members who aren't already in TV mode. */
  onTVMode?: () => void;
}) {
  const unseenCount = useUnseenGuideItems().length; // the nav button only exists while something new is waiting
  const { pathname } = useLocation();
  const on = (paths: string[]) => paths.some((p) => pathname.startsWith(p));
  const metsActive = on(METS_PATHS);

  const go = (e: Entry) => (e.gate === "pro" ? goPro(e.to) : goProtected(e.to));
  const onNow = useLiveNow();
  const mets = METS.filter((e) => !e.membersOnly || isLoggedIn);

  return (
    <NavMenu.Root data-guide="top-nav" delayDuration={60} skipDelayDuration={250} className="relative hidden md:block" aria-label="Main">
      <NavMenu.List className="flex items-center gap-0 lg:gap-0.5 xl:gap-1">
        <TopLink to="/" className="hidden lg:block">Home</TopLink>
        <TopLink to="/community" onClick={() => goProtected("/community")}>Community</TopLink>

        {/* Only there while something is on air */}
        {onNow.watch && (
          <NavMenu.Item>
            <NavMenu.Link asChild>
              <button type="button" data-guide="nav-watch-live" aria-label="Watch live, on air now" onClick={() => goPro("/metsxmfanzone")} className={pill}>
                Watch <LiveBadge />
              </button>
            </NavMenu.Link>
          </NavMenu.Item>
        )}
        <TopLink to="/podcast">
          <img src={podcastLogo} alt="" className="hidden h-6 w-auto object-contain xl:block" />
          Podcast
          {onNow.podcast && <LiveBadge />}
        </TopLink>
        <TopLink to="/blog">Blog</TopLink>
        <TopLink to="/merch">Merch</TopLink>

        <NavMenu.Item className="relative">
          <NavMenu.Trigger data-guide="nav-mets" className={cn(pill, metsActive && activePill)}>
            Mets
            <ChevronDown className="h-3.5 w-3.5 opacity-70 transition-transform duration-200 [[data-state=open]>&]:rotate-180" aria-hidden />
          </NavMenu.Trigger>
          <NavMenu.Content className={panel}>
            <div className={cn(card, "w-[320px]")}>
              {mets.map((e) => <Row key={e.label} e={e} onGo={go} />)}
            </div>
          </NavMenu.Content>
        </NavMenu.Item>

        {!isLoggedIn && <TopLink to="/pricing">Pricing</TopLink>}
        {unseenCount > 0 && <NavMenu.Item>
          <NavMenu.Link asChild>
            <button type="button" data-guide="guide-button" aria-label="What's new" onClick={() => window.dispatchEvent(new CustomEvent("mxfz:open-guide", { detail: "list" }))} className={pill}>
              <HelpCircle className="h-4 w-4" aria-hidden />
              <span className="hidden lg:inline">What's new</span>
            </button>
          </NavMenu.Link>
        </NavMenu.Item>}
        {onTVMode && (
          <NavMenu.Item>
            <NavMenu.Link asChild>
              <button type="button" data-guide="nav-tv-mode" onClick={onTVMode} className={pill}>
                <Tv className="h-4 w-4" aria-hidden />
                TV Mode
              </button>
            </NavMenu.Link>
          </NavMenu.Item>
        )}
      </NavMenu.List>
    </NavMenu.Root>
  );
}
