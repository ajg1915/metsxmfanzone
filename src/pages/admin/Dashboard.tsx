import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, CheckCircle2, ChevronRight, ClipboardCheck, ClipboardList, FolderOpen, Loader2, Mail, Monitor, PenLine, Radio, Sparkles, Truck, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { fetchFeedHealth } from "@/lib/feedHealth";
import { adminOrders } from "@/lib/shopApi";
import { useDraftsWaiting } from "@/hooks/useDraftsWaiting";
import { useMembers } from "@/components/admin/members/useMembers";

type Stream = { id: string; title: string | null };
type Extra = { live: Stream[]; feeds: number; toShip: number; applications: number; ready: boolean };

/** The first screen: what is waiting on Anthony, what is live, and the pages he opens most. */
export default function AdminDashboard() {
  const drafts = useDraftsWaiting("home") ?? 0;
  const members = useMembers();
  const [x, setX] = useState<Extra>({ live: [], feeds: 0, toShip: 0, applications: 0, ready: false });

  useEffect(() => {
    let off = false;
    const pending = (table: "writer_applications" | "podcaster_applications") =>
      supabase.from(table).select("id", { count: "exact", head: true }).eq("status", "pending").then((r) => r.count || 0);
    // Each check stands alone: one that fails is left out instead of blanking the page.
    Promise.allSettled([
      supabase.from("live_streams").select("id, title").eq("status", "live").then((r) => r.data || []),
      fetchFeedHealth().then((d) => (d && d.overall !== "healthy" ? d.problemCount ?? 0 : 0)),
      adminOrders().then((d) => d.totals.to_ship),
      pending("writer_applications"),
      pending("podcaster_applications"),
    ]).then(([live, feeds, ship, writers, podcasters]) => {
      if (off) return;
      const v = <T,>(r: PromiseSettledResult<T>, d: T) => (r.status === "fulfilled" ? r.value : d);
      setX({ live: v(live as PromiseSettledResult<Stream[]>, []), feeds: v(feeds, 0), toShip: v(ship, 0), applications: v(writers, 0) + v(podcasters, 0), ready: true });
    });
    return () => { off = true; };
  }, []);

  const toFix = new Set(members.issues.map((i) => i.memberId || i.key)).size;
  const paying = members.members.filter((m) => m.group === "paying").length;
  const n = (c: number, one: string, many: string) => `${c} ${c === 1 ? one : many}`;
  const needs = [
    { n: drafts, label: n(drafts, "article to approve", "articles to approve"), hint: "Read it, then post or reject it", url: "/admin/drafts", icon: ClipboardCheck },
    { n: toFix, label: n(toFix, "account to fix", "accounts to fix"), hint: [...new Set(members.issues.map((i) => i.kind))].slice(0, 2).join(", "), url: "/admin/user-management?tab=fix", icon: Users },
    { n: x.toShip, label: n(x.toShip, "order to ship", "orders to ship"), hint: "Add tracking once it's on its way", url: "/admin/shop/orders", icon: Truck },
    { n: x.feeds, label: n(x.feeds, "feed problem", "feed problems"), hint: "Video, news or schedule isn't loading", url: "/admin/live-streams?tab=health", icon: AlertTriangle },
    { n: x.applications, label: n(x.applications, "new application", "new applications"), hint: "Someone wants to write or podcast", url: "/admin/writer-applications", icon: ClipboardList },
  ].filter((i) => i.n > 0);
  const checking = !x.ready || members.loading || members.checking;

  const shortcuts = [
    { label: "Write", icon: PenLine, url: "/admin/drafts/new" },
    { label: "Streams", icon: Radio, url: "/admin/live-streams" },
    { label: "Stories", icon: Sparkles, url: "/admin/stories" },
    { label: "My player", icon: Monitor, url: "/admin/private-player" },
    { label: "Email", icon: Mail, url: "/admin/email-editor" },
    { label: "Photos", icon: FolderOpen, url: "/admin/media-library" },
  ];

  return (
    <div className="grid items-start gap-6 text-[#e9eff7] lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-10">
      <section className="!p-0">
        <h2 className="mb-3 flex items-center gap-2.5 !text-xl !font-bold">Needs you today{checking && <Loader2 className="h-5 w-5 animate-spin text-[#9dafc8]" aria-label="Still checking" />}</h2>
        {needs.length > 0 ? (
          <ul className="overflow-hidden rounded-2xl border border-[#283858] bg-[#111c31]">
            {needs.map((i) => (
              <li key={i.url} className="border-b border-[#22314f] last:border-b-0">
                <Link to={i.url} className="flex min-h-[76px] items-center gap-3.5 px-4 hover:bg-white/[0.04] active:bg-white/5">
                  <i.icon className="h-6 w-6 flex-none text-[#ff9a6b]" aria-hidden="true" />
                  <span className="min-w-0 flex-1"><span className="block text-[17px] font-bold">{i.label}</span>{i.hint && <span className="block truncate text-sm text-[#b4c3d8]">{i.hint}</span>}</span>
                  <ChevronRight className="h-5 w-5 flex-none text-[#9dafc8]" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-2xl border border-[#283858] bg-[#111c31] px-5 py-8 text-center">
            {checking ? <p className="text-[15px] text-[#b4c3d8]">Checking articles, accounts, orders and feeds</p> : <><CheckCircle2 className="mx-auto h-8 w-8 text-[#8fd6a8]" aria-hidden="true" /><p className="mt-3 text-[17px] font-bold">Nothing is waiting on you</p></>}
          </div>
        )}
      </section>

      <div className="space-y-6">
        <section className="!p-0">
          <h2 className="mb-3 !text-xl !font-bold">Go to</h2>
          <div className="grid grid-cols-3 gap-2">
            {shortcuts.map((s) => (
              <Link key={s.label} to={s.url} className="flex min-h-[84px] flex-col items-center justify-center gap-2 rounded-2xl border border-[#283858] bg-[#111c31] text-[15px] font-semibold hover:bg-[#1a2946] active:bg-[#1a2946]"><s.icon className="h-6 w-6 text-[#ff9a6b]" aria-hidden="true" />{s.label}</Link>
            ))}
          </div>
        </section>
        <section className="!p-0">
          <h2 className="mb-1 !text-xl !font-bold">Right now</h2>
          <Link to="/admin/live-streams" className="flex min-h-14 items-center justify-between gap-3 border-b border-[#22314f] text-[15px]"><span className="text-[#b4c3d8]">On the air</span><span className="min-w-0 truncate text-right font-semibold">{!x.ready ? "" : x.live.length === 0 ? "Nothing" : x.live.length === 1 ? x.live[0].title || "1 stream" : `${x.live.length} streams`}</span></Link>
          <Link to="/admin/user-management?tab=accounts" className="flex min-h-14 items-center justify-between gap-3 text-[15px]"><span className="text-[#b4c3d8]">Paying members</span><span className="font-semibold tabular-nums">{members.loading ? "" : paying}</span></Link>
        </section>
      </div>
    </div>
  );
}
