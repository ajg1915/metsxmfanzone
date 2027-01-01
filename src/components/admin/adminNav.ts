import {
  Home, Zap, FileText, Video, Radio, Bell, Mic, TrendingUp, Users, Mail, Palette, Trophy, Wallpaper,
  Activity, PenLine, Settings, Sparkles, Monitor, ClipboardList, Star, FolderOpen, Gift, Bot, Search,
  MessageSquareHeart, LayoutTemplate, Calendar, CreditCard, Tv, ClipboardCheck, ShoppingBag, Package, Truck,
  BookOpen, Megaphone, Layers, Share2, MessageSquare, Globe,
} from "lucide-react";

type Icon = React.ComponentType<{ className?: string }>;

export type AdminNavItem = { title: string; url: string; icon: Icon; /** extra words people may search for */ also?: string };

/**
 * One section of the admin.
 * - tabs: the pages used most, always visible as tabs (five at most, short names so they fit a phone)
 * - more: the rest, one tap away behind "More"
 */
export type AdminHub = { key: string; title: string; icon: Icon; hint: string; tabs: AdminNavItem[]; more: AdminNavItem[] };

export const ADMIN_HUBS: AdminHub[] = [
  {
    key: "home", title: "Home", icon: Home, hint: "What needs you today",
    tabs: [
      { title: "Today", url: "/admin", icon: Home, also: "home dashboard" },
      { title: "Daily tools", url: "/admin/daily-actions", icon: Zap, also: "daily actions refresh video ideas push" },
    ],
    more: [],
  },
  {
    key: "content", title: "Content", icon: FileText, hint: "Articles, stories, shows, photos",
    tabs: [
      { title: "Articles", url: "/admin/drafts", icon: ClipboardCheck, also: "drafts blog approve write" },
      { title: "Stories", url: "/admin/stories", icon: Sparkles },
      { title: "Podcasts", url: "/admin/podcasts", icon: Mic, also: "podcast studio episodes audio" },
      { title: "Photos", url: "/admin/media-library", icon: FolderOpen, also: "media library images" },
    ],
    more: [
      { title: "Write an article", url: "/admin/drafts/new", icon: PenLine },
      { title: "Highlights", url: "/admin/video-gallery-management", icon: Video, also: "videos replays" },
      { title: "Game recaps", url: "/admin/game-recaps", icon: Trophy },
      { title: "Community posts", url: "/admin/posts", icon: MessageSquare },
    ],
  },
  {
    key: "live", title: "Live", icon: Radio, hint: "Streams, radio, game day",
    tabs: [
      { title: "Streams", url: "/admin/live-streams", icon: Radio, also: "live streams feeds health games events" },
      { title: "Radio", url: "/admin/podcast-live-stream", icon: Mic, also: "live podcast radio" },
      { title: "Rooms", url: "/admin/gameday-live", icon: Users, also: "radio network voice rooms scheduled shows" },
      { title: "My player", url: "/admin/private-player", icon: Monitor, also: "private player" },
    ],
    more: [
      { title: "Picks", url: "/admin/predictions", icon: Star, also: "anthony's predictions" },
      { title: "Lineup card", url: "/admin/lineup-card", icon: LayoutTemplate },
      { title: "Game alerts", url: "/admin/game-alerts", icon: Megaphone },
      { title: "Player notes", url: "/admin/roster-details", icon: Users, also: "roster details contracts" },
      { title: "MetsXM Player", url: "/metsxm-player", icon: Monitor },
    ],
  },
  {
    key: "members", title: "Members", icon: Users, hint: "Accounts, billing, plans",
    tabs: [{ title: "Members", url: "/admin/user-management", icon: Users, also: "accounts to fix signups billing paypal subscriptions staff roles" }],
    more: [
      { title: "Plans and prices", url: "/admin/plans", icon: CreditCard, also: "plans and access" },
      { title: "Trials and promos", url: "/admin/trials", icon: Star },
      { title: "Feedback", url: "/admin/feedback", icon: MessageSquareHeart },
      { title: "Free shirts", url: "/admin/shirt-claims", icon: Gift },
      { title: "Sweepstakes", url: "/admin/sweepstakes", icon: Gift },
      { title: "Writer applications", url: "/admin/writer-applications", icon: ClipboardList },
      { title: "Podcaster applications", url: "/admin/podcaster-applications", icon: Mic },
    ],
  },
  {
    key: "messages", title: "Messages", icon: Mail, hint: "Email and phone alerts",
    tabs: [
      { title: "Email", url: "/admin/email-editor", icon: Mail, also: "email editor compose send" },
      { title: "Newsletter", url: "/admin/newsletter", icon: FileText },
      { title: "Phone alerts", url: "/admin/game-notifications", icon: Bell, also: "push notifications" },
    ],
    more: [
      { title: "Email design", url: "/admin/email-templates", icon: Palette, also: "email templates" },
      { title: "Policy notices", url: "/admin/policy-updates", icon: FileText, also: "policy updates" },
    ],
  },
  {
    key: "shop", title: "Shop", icon: ShoppingBag, hint: "Orders and products",
    tabs: [
      { title: "Orders", url: "/admin/shop/orders", icon: Truck, also: "shipping refunds" },
      { title: "Products", url: "/admin/shop/products", icon: Package },
    ],
    more: [{ title: "See the shop", url: "/shop", icon: ShoppingBag }],
  },
  {
    key: "site", title: "Site", icon: Globe, hint: "Stats, Google, look, settings",
    tabs: [
      { title: "Stats", url: "/admin/realtime-analytics", icon: TrendingUp, also: "real-time analytics visitors" },
      { title: "Google", url: "/admin/seo", icon: Search, also: "seo settings search" },
      { title: "Front page", url: "/admin/front-page", icon: Wallpaper },
      { title: "Settings", url: "/admin/settings", icon: Settings },
    ],
    more: [
      { title: "Daily reports", url: "/admin/daily-reports", icon: ClipboardList },
      { title: "Logins and activity", url: "/admin/activity", icon: Activity },
      { title: "Welcome screen", url: "/admin/welcome-screen", icon: Monitor },
      { title: "Sign-in backgrounds", url: "/admin/backgrounds", icon: Wallpaper },
      { title: "TV app colors", url: "/admin/tv-colors", icon: Tv },
      { title: "Site guide", url: "/admin/guide", icon: BookOpen, also: "mobile guide" },
      { title: "Member walkthrough", url: "/admin/tutorials", icon: BookOpen, also: "tutorials onboarding" },
      { title: "Sponsor ads", url: "/admin/business-ads", icon: Megaphone, also: "business ads" },
    ],
  },
];

/**
 * Put away Jan 2027: nothing on the site uses these any more, or another page replaced them.
 * The pages and their data still exist. To bring one back, move its line into a section above.
 */
export const ADMIN_PUT_AWAY: AdminNavItem[] = [
  { title: "AI Assistant", url: "/admin/ai-assistant", icon: Bot },
  { title: "Hero slides", url: "/admin/hero", icon: Layers },
  { title: "Popup alerts", url: "/admin/popup-notifications", icon: Megaphone },
  { title: "Toast prompts", url: "/admin/toast-prompts", icon: Bell },
  { title: "Events", url: "/admin/events", icon: Calendar },
  { title: "Player of the Month", url: "/admin/player-of-the-month", icon: Trophy },
  { title: "Loyalty rewards", url: "/admin/loyalty-rewards", icon: Gift },
  { title: "Podcast outlines", url: "/admin/podcast-outlines", icon: ClipboardList },
  { title: "Social accounts", url: "/admin/social-media", icon: Share2 },
];

/** Where tapping a section lands: its first tab. */
export const hubLandingUrl = (hub: AdminHub) => hub.tabs[0].url;

/** Every page in a section. */
export const hubItems = (hub: AdminHub): AdminNavItem[] => [...hub.tabs, ...hub.more];

export type FoundPage = AdminNavItem & { section: string };
const ALL_PAGES: FoundPage[] = [
  ...ADMIN_HUBS.flatMap((hub) => hubItems(hub).map((item) => ({ ...item, section: hub.title }))),
  ...ADMIN_PUT_AWAY.map((item) => ({ ...item, section: "Put away" })),
];

/** Finds pages by name, section or an older name for the same page. */
export const searchPages = (query: string): FoundPage[] => {
  const q = query.trim().toLowerCase();
  return q ? ALL_PAGES.filter((i) => `${i.title} ${i.section} ${i.also || ""}`.toLowerCase().includes(q)) : [];
};
export const allPages = () => ALL_PAGES;

export const isUrlActive = (url: string, path: string) =>
  url === "/admin" ? path === url : path === url || path.startsWith(url + "/");

/** The page in a list that owns the current path. Longest match wins, so "/admin/drafts/new" beats "/admin/drafts". */
export const activeItem = (items: AdminNavItem[], path: string) =>
  items.filter((i) => isUrlActive(i.url, path)).sort((a, b) => b.url.length - a.url.length)[0];

/** The section that owns the current path. */
export const findActiveHub = (path: string): AdminHub | undefined => {
  let best: { hub: AdminHub; len: number } | undefined;
  for (const hub of ADMIN_HUBS) {
    const hit = activeItem(hubItems(hub), path);
    if (hit && (!best || hit.url.length > best.len)) best = { hub, len: hit.url.length };
  }
  return best?.hub;
};

/** Bottom bar on phones: these four, plus More. */
export const ADMIN_QUICK_HUBS = ["home", "content", "live", "members"];
