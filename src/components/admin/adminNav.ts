import {
  Home, Zap, FileText, Video, Radio, Bell, Mic, TrendingUp,
  Users, Mail, Palette,
  Megaphone, BookOpen, Trophy, Send, Wallpaper,
  Activity, PenLine, Settings, Layers, Sparkles, Monitor,
  ClipboardList, Star, BarChart3, Share2, FolderOpen, Gift, Bot, Search, MessageSquareHeart,
  LayoutTemplate, Calendar, CreditCard, Tv, ClipboardCheck, ShoppingBag, Package, Truck,
} from "lucide-react";

type Icon = React.ComponentType<{ className?: string }>;

export type AdminNavItem = {
  title: string;
  url: string;
  icon: Icon;
};

export type AdminNavSection = {
  title: string;
  icon: Icon;
  items: AdminNavItem[];
};

/** A tab inside a hub. A group with several pages shows them as pills under the tab. */
export type AdminHubGroup = {
  title: string;
  items: AdminNavItem[];
};

export type AdminHub = {
  key: string;
  title: string;
  icon: Icon;
  hint: string;
  groups: AdminHubGroup[];
};

export const ADMIN_HUBS: AdminHub[] = [
  {
    key: "home",
    title: "Home",
    icon: Home,
    hint: "Dashboard, daily actions",
    groups: [
      {
        title: "Home",
        items: [
          { title: "Dashboard", url: "/admin", icon: Home },
          { title: "Daily Actions", url: "/admin/daily-actions", icon: Zap },
        ],
      },
    ],
  },
  {
    key: "live",
    title: "Live",
    icon: Radio,
    hint: "Streams, radio, players",
    groups: [
      {
        title: "Live",
        items: [
          { title: "Live Streams", url: "/admin/live-streams", icon: Radio },
          { title: "Live Podcast Radio", url: "/admin/podcast-live-stream", icon: Mic },
          { title: "Radio Network", url: "/admin/gameday-live", icon: Radio },
          { title: "Private Player", url: "/admin/private-player", icon: Monitor },
          { title: "MetsXM Player", url: "/metsxm-player", icon: Monitor },
        ],
      },
    ],
  },
  {
    key: "content",
    title: "Content",
    icon: FileText,
    hint: "Drafts, articles, media, podcasts",
    groups: [
      {
        title: "Articles",
        items: [
          { title: "Drafts", url: "/admin/drafts", icon: ClipboardCheck },
          { title: "Write Article", url: "/admin/drafts/new", icon: PenLine },
        ],
      },
      {
        title: "Stories & Hero",
        items: [
          { title: "Stories", url: "/admin/stories", icon: Sparkles },
          { title: "Hero Slides", url: "/admin/hero", icon: Layers },
        ],
      },
      {
        title: "Media",
        items: [
          { title: "Media Library", url: "/admin/media-library", icon: FolderOpen },
          { title: "Highlights", url: "/admin/video-gallery-management", icon: Video },
          { title: "Game Recaps", url: "/admin/game-recaps", icon: Trophy },
        ],
      },
      {
        title: "Podcasts",
        items: [
          { title: "Podcast Studio", url: "/admin/podcasts", icon: Mic },
          { title: "Podcast Outlines", url: "/admin/podcast-outlines", icon: ClipboardList },
        ],
      },
      {
        title: "Community & Help",
        items: [
          { title: "Community Posts", url: "/admin/posts", icon: FileText },
          { title: "Tutorials", url: "/admin/tutorials", icon: BookOpen },
          { title: "Mobile Guide", url: "/admin/guide", icon: BookOpen },
        ],
      },
    ],
  },
  {
    key: "shop",
    title: "Shop",
    icon: ShoppingBag,
    hint: "Products, orders, shipping",
    groups: [
      {
        title: "Shop",
        items: [
          { title: "Orders", url: "/admin/shop/orders", icon: Truck },
          { title: "Products", url: "/admin/shop/products", icon: Package },
          { title: "View Shop", url: "/shop", icon: ShoppingBag },
        ],
      },
    ],
  },
  {
    key: "members",
    title: "Members",
    icon: Users,
    hint: "People, plans, rewards",
    groups: [
      {
        title: "People",
        items: [
          { title: "Members", url: "/admin/user-management", icon: Users },
          { title: "Subscriptions", url: "/admin/subscriptions", icon: CreditCard },
          { title: "Plans and Access", url: "/admin/plans", icon: CreditCard },
          { title: "Trials & Promos", url: "/admin/trials", icon: Star },
        ],
      },
      {
        title: "Rewards",
        items: [
          { title: "Loyalty Rewards", url: "/admin/loyalty-rewards", icon: Gift },
          { title: "Sweepstakes", url: "/admin/sweepstakes", icon: Gift },
        ],
      },
      {
        title: "Applications",
        items: [
          { title: "Podcaster Apps", url: "/admin/podcaster-applications", icon: Mic },
          { title: "Writer Apps", url: "/admin/writer-applications", icon: ClipboardList },
        ],
      },
    ],
  },
  {
    key: "engage",
    title: "Engage",
    icon: Bell,
    hint: "Alerts, fan features",
    groups: [
      {
        title: "Fan Features",
        items: [
          { title: "Predictions", url: "/admin/predictions", icon: Star },
          { title: "Events", url: "/admin/events", icon: Calendar },
          { title: "Player of Month", url: "/admin/player-of-the-month", icon: Trophy },
          { title: "Roster Details", url: "/admin/roster-details", icon: Users },
          { title: "Lineup Card", url: "/admin/lineup-card", icon: LayoutTemplate },
          { title: "Free Shirts", url: "/admin/shirt-claims", icon: Gift },
        ],
      },
      {
        title: "Alerts",
        items: [
          { title: "Push Notifications", url: "/admin/game-notifications", icon: Bell },
          { title: "Game Alerts", url: "/admin/game-alerts", icon: Megaphone },
          { title: "Popup Alerts", url: "/admin/popup-notifications", icon: Megaphone },
          { title: "Toast Prompts", url: "/admin/toast-prompts", icon: Bell },
        ],
      },
    ],
  },
  {
    key: "marketing",
    title: "Marketing",
    icon: Mail,
    hint: "Email, ads, social, SEO",
    groups: [
      {
        title: "Email",
        items: [
          { title: "Newsletter", url: "/admin/newsletter", icon: Mail },
          { title: "Email Editor", url: "/admin/email-editor", icon: Send },
          { title: "Email Templates", url: "/admin/email-templates", icon: Palette },
          { title: "Policy Updates", url: "/admin/policy-updates", icon: FileText },
        ],
      },
      { title: "Member Feedback", items: [{ title: "Member Feedback", url: "/admin/feedback", icon: MessageSquareHeart }] },
      { title: "Business Ads", items: [{ title: "Business Ads", url: "/admin/business-ads", icon: Megaphone }] },
      { title: "Social Media", items: [{ title: "Social Media", url: "/admin/social-media", icon: Share2 }] },
      { title: "SEO Settings", items: [{ title: "SEO Settings", url: "/admin/seo", icon: Search }] },
    ],
  },
  {
    key: "insights",
    title: "Insights",
    icon: BarChart3,
    hint: "Stats, reports, AI",
    groups: [
      {
        title: "Insights",
        items: [
          { title: "Real-Time Stats", url: "/admin/realtime-analytics", icon: TrendingUp },
          { title: "Daily Reports", url: "/admin/daily-reports", icon: ClipboardList },
          { title: "Activity & Logins", url: "/admin/activity", icon: Activity },
          { title: "AI Assistant", url: "/admin/ai-assistant", icon: Bot },
        ],
      },
    ],
  },
  {
    key: "settings",
    title: "Settings",
    icon: Settings,
    hint: "Site look and admin",
    groups: [
      {
        title: "Settings",
        items: [
          { title: "Admin Settings", url: "/admin/settings", icon: Settings },
          { title: "Welcome Screen", url: "/admin/welcome-screen", icon: Monitor },
          { title: "Front Page sections", url: "/admin/front-page", icon: Wallpaper },
          { title: "TV App Colours", url: "/admin/tv-colors", icon: Tv },
          { title: "Backgrounds", url: "/admin/backgrounds", icon: Wallpaper },
        ],
      },
    ],
  },
];

/** Where tapping a hub in the sidebar or bottom bar lands: its first page. */
export const hubLandingUrl = (hub: AdminHub) => hub.groups[0].items[0].url;

export const hubPageCount = (hub: AdminHub) =>
  hub.groups.reduce((n, g) => n + g.items.length, 0);

/** Flat page list for a hub. */
export const hubItems = (hub: AdminHub): AdminNavItem[] => hub.groups.flatMap((g) => g.items);

/** Same pages as before, grouped by hub. Used by search (command palette and sidebar). */
export const ADMIN_NAV: AdminNavSection[] = ADMIN_HUBS.map((hub) => ({
  title: hub.title,
  icon: hub.icon,
  items: hubItems(hub),
}));

export const ADMIN_NAV_ITEMS: Array<AdminNavItem & { section: string }> = ADMIN_NAV.flatMap(
  (section) => section.items.map((item) => ({ ...item, section: section.title }))
);

const isUrlActive = (url: string, path: string) =>
  url === "/admin" ? path === url : path === url || path.startsWith(url + "/");

/** The hub that owns the current path. Longest matching page url wins. */
export const findActiveHub = (path: string): AdminHub | undefined => {
  let best: { hub: AdminHub; len: number } | undefined;
  for (const hub of ADMIN_HUBS) {
    for (const item of hubItems(hub)) {
      if (isUrlActive(item.url, path) && (!best || item.url.length > best.len)) {
        best = { hub, len: item.url.length };
      }
    }
  }
  return best?.hub;
};

/** The tab group that owns the current path inside a hub. */
export const findActiveGroup = (hub: AdminHub, path: string): AdminHubGroup | undefined => {
  let best: { group: AdminHubGroup; len: number } | undefined;
  for (const group of hub.groups) {
    for (const item of group.items) {
      if (isUrlActive(item.url, path) && (!best || item.url.length > best.len)) {
        best = { group, len: item.url.length };
      }
    }
  }
  return best?.group;
};

export { isUrlActive };

/** Bottom bar on phones: four hubs plus a Menu button that opens every hub. */
export const ADMIN_QUICK_HUBS = ["home", "live", "content", "members"];
