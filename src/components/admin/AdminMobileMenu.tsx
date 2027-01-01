import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, Search } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { ADMIN_HUBS, ADMIN_PUT_AWAY, hubItems, isUrlActive, searchPages, type AdminNavItem } from "@/components/admin/adminNav";

type Props = { open: boolean; onOpenChange: (open: boolean) => void; onSignOut?: () => void };

/** Phone menu: every page, grouped by section, each one tap away. */
export function AdminMobileMenu({ open, onOpenChange, onSignOut }: Props) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [query, setQuery] = useState("");
  const [away, setAway] = useState(false);
  const results = searchPages(query);
  const close = () => { setQuery(""); setAway(false); onOpenChange(false); };

  const page = (item: AdminNavItem, note?: string) => {
    const on = item.url === "/admin" ? pathname === item.url : pathname === item.url || (isUrlActive(item.url, pathname) && item.url !== "/admin/drafts");
    return (
      <li key={item.url}>
        <Link to={item.url} onClick={close} aria-current={on ? "page" : undefined} className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold ${on ? "bg-[#ff5910]/15 text-[#ffb08a]" : "bg-[#111c31] text-[#e9eff7] active:bg-white/10"}`}>
          <item.icon className="h-5 w-5 flex-none text-[#ff9a6b]" />
          <span className="min-w-0 flex-1 leading-tight">{item.title}{note && <span className="block text-[13px] font-normal text-[#9dafc8]">{note}</span>}</span>
        </Link>
      </li>
    );
  };

  return (
    <Sheet open={open} onOpenChange={(v) => (v ? onOpenChange(true) : close())}>
      <SheetContent side="bottom" className="admin-shell flex h-[92dvh] flex-col gap-4 rounded-t-3xl border-white/10 bg-[#0b1220] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-[#e9eff7]">
        <SheetTitle className="text-2xl font-bold text-white">All pages</SheetTitle>
        <SheetDescription className="sr-only">Every admin page, grouped by section.</SheetDescription>
        <label className="flex h-12 flex-none items-center gap-2.5 rounded-xl border border-[#3a4d73] bg-[#111c31] px-3.5">
          <Search className="h-5 w-5 text-[#9dafc8]" aria-hidden="true" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a page" aria-label="Find a page" className="min-w-0 flex-1 bg-transparent text-base text-white placeholder:text-[#9dafc8] focus:outline-none" />
        </label>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain">
          {query.trim() ? (
            results.length ? <ul className="space-y-2">{results.map((i) => page(i, i.section))}</ul> : <p className="px-1 py-4 text-[15px] text-[#b4c3d8]">No page matches that. Try a shorter word.</p>
          ) : (
            <>
              {ADMIN_HUBS.map((hub) => (
                <section key={hub.key} className="!p-0">
                  <h2 className="mb-2 !text-base !font-bold text-white">{hub.title}</h2>
                  <ul className="grid grid-cols-2 gap-2">{hubItems(hub).map((i) => page(i))}</ul>
                </section>
              ))}
              <section className="!p-0">
                <button type="button" aria-expanded={away} onClick={() => setAway(!away)} className="flex min-h-11 w-full items-center justify-between text-[15px] font-semibold text-[#b4c3d8]">Put away ({ADMIN_PUT_AWAY.length})<ChevronDown className={`h-5 w-5 transition-transform ${away ? "rotate-180" : ""}`} aria-hidden="true" /></button>
                {away && <><p className="mb-2 text-sm text-[#9dafc8]">The site no longer uses these. They still open if you need them.</p><ul className="grid grid-cols-2 gap-2">{ADMIN_PUT_AWAY.map((i) => page(i))}</ul></>}
              </section>
            </>
          )}
        </div>

        <div className="flex flex-none gap-2">
          <button type="button" onClick={() => { close(); navigate("/"); }} className="h-12 flex-1 rounded-xl border border-[#3a4d73] text-[15px] font-semibold">View site</button>
          {onSignOut && <button type="button" onClick={() => { close(); onSignOut(); }} className="h-12 flex-1 rounded-xl border border-[#3a4d73] text-[15px] font-semibold">Sign out</button>}
        </div>
      </SheetContent>
    </Sheet>
  );
}
