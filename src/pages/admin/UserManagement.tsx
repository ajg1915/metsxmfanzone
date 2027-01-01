import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronRight, Eye, EyeOff, Loader2, MoreHorizontal } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import RolesTab from "@/components/admin/RolesTab";
import { ADMIN_HUBS, hubItems } from "@/components/admin/adminNav";
import { AccountPanel } from "@/components/admin/members/AccountPanel";
import { FixList } from "@/components/admin/members/FixList";
import { useMembers, type MembersApi } from "@/components/admin/members/useMembers";
import { AskProvider, field, secondary, toneText } from "@/components/admin/members/ui";
import { mailto, money, paidThrough, planLabel, shortDate, signupStep, type Group, type Member } from "@/lib/memberAdmin";
import { maskEmail, maskSensitiveField } from "@/utils/secureDataVault";

type Tab = "fix" | "accounts" | "signups" | "billing" | "staff";
type Show = (v: string, kind?: "name" | "email") => string;
const TABS: [Tab, string][] = [["fix", "To fix"], ["accounts", "Accounts"], ["signups", "Signups"], ["billing", "Billing"]];
const GROUPS: [Group | "all", string][] = [["all", "All"], ["paying", "Paying"], ["nopayment", "No payment"], ["trial", "Trial"], ["noplan", "No plan"], ["staff", "Staff"], ["test", "Test"]];
const HIDE_KEY = "mxf_admin_hide_names";
const DAY = 86_400_000;

const useIsPC = () => {
  const [pc, setPc] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  useEffect(() => {
    const q = window.matchMedia("(min-width: 1024px)");
    const on = () => setPc(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return pc;
};

const ago = (v: string) => {
  const d = new Date(v);
  const days = Math.round((new Date(new Date().toDateString()).getTime() - new Date(d.toDateString()).getTime()) / DAY);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : shortDate(v);
};

function AccountList({ api, show, selected, onOpen, query, setQuery, group, setGroup }: {
  api: MembersApi; show: Show; selected: string | null; onOpen: (id: string) => void;
  query: string; setQuery: (v: string) => void; group: Group | "all"; setGroup: (g: Group | "all") => void;
}) {
  const { members } = api;
  const flagged = useMemo(() => new Map(api.issues.filter((i) => i.memberId).reverse().map((i) => [i.memberId!, i])), [api.issues]);
  const q = query.trim().toLowerCase();
  const rows = members
    .filter((m) => (group === "all" || m.group === group) && (!q || `${m.name} ${m.email} ${m.phone || ""}`.toLowerCase().includes(q)))
    .sort((a, b) => Number(flagged.has(b.id)) - Number(flagged.has(a.id)) || Number(b.active) - Number(a.active));
  const line = (m: Member) => { const i = flagged.get(m.id); return i ? { text: i.kind, tone: i.tone } : { text: m.line, tone: m.tone }; };
  return (
    <div>
      <label htmlFor="member-search" className="sr-only">Search by name or email</label>
      <input id="member-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or email" className={field} />
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 py-3 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
        {GROUPS.map(([key, label]) => {
          const n = key === "all" ? members.length : members.filter((m) => m.group === key).length;
          if (!n && key !== "all" && key !== group) return null;
          const on = group === key;
          return <button key={key} type="button" aria-pressed={on} onClick={() => setGroup(key)} className={`min-h-11 flex-none rounded-full border px-4 text-sm font-semibold ${on ? "bg-[#ff5910] text-[#0b1220]" : "text-[#e9eff7] hover:bg-white/5"}`}>{label} {n}</button>;
        })}
      </div>

      <ul className="-mx-4 border-t border-[#283858] sm:mx-0 lg:hidden">
        {rows.map((m) => (
          <li key={m.id}><button type="button" onClick={() => onOpen(m.id)} className="flex min-h-[76px] w-full items-center gap-3 border-b border-[#1d2a45] px-4 text-left active:bg-white/5">
            <span aria-hidden="true" className="grid h-10 w-10 flex-none place-items-center rounded-full bg-[#1e3a6e] text-sm font-bold uppercase">{m.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2)}</span>
            <span className="min-w-0 flex-1"><span className="block truncate text-base font-semibold">{show(m.name)}</span><span className={`block truncate text-sm ${toneText[line(m).tone]}`}>{line(m).text}</span></span>
            <span className="flex-none text-sm font-semibold text-[#c5d1e2]">{m.planLabel}</span><ChevronRight className="h-[18px] w-[18px] flex-none text-[#9dafc8]" aria-hidden="true" />
          </button></li>
        ))}
      </ul>

      <table className="hidden w-full table-fixed !text-[15px] lg:table">
        <thead><tr className="text-left [&_th]:!text-[13px] [&_th]:!normal-case [&_th]:!tracking-normal [&_th]:h-11 [&_th]:px-3 [&_th]:!font-semibold [&_th]:!text-[#9dafc8]">
          <th scope="col" className="w-[42%]">Account</th><th scope="col" className="w-[16%]">Plan</th><th scope="col">What's going on</th><th scope="col" className="w-[15%]">Joined</th>
        </tr></thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.id} onClick={() => onOpen(m.id)} className={`cursor-pointer border-t border-[#1d2a45] [&_td]:px-3 ${selected === m.id ? "bg-[#1a2946]" : "hover:bg-white/[0.04]"}`}>
              <td className="h-[60px]"><button type="button" aria-current={selected === m.id || undefined} onClick={(e) => { e.stopPropagation(); onOpen(m.id); }} className="block w-full min-w-0 text-left"><span className="block truncate font-semibold">{show(m.name)}</span><span className="block truncate text-[13px] text-[#9dafc8]">{show(m.email, "email")}</span></button></td>
              <td>{m.planLabel}</td><td className={toneText[line(m).tone]}>{line(m).text}</td><td className="text-[#b4c3d8]">{shortDate(m.joined)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="px-4 py-10 text-center text-[15px] text-[#b4c3d8]">No account matches that. Try part of the email.</p>}
    </div>
  );
}

function Signups({ api, show, onOpen }: { api: MembersApi; show: Show; onOpen: (id: string) => void }) {
  const [range, setRange] = useState("90");
  const list = api.members.filter((m) => m.joined && (range === "all" || Date.now() - new Date(m.joined).getTime() < Number(range) * DAY));
  const stuck = list.filter((m) => m.group !== "staff" && m.group !== "test" && signupStep(m, api.report) < 3).length;
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 pb-4">
        <div><h2 className="!text-xl !font-bold">{list.length ? `${stuck} of ${list.length} never paid` : "No new signups"}</h2><p className="mt-1 text-sm text-[#9dafc8]">How far each new account made it</p></div>
        <div className="w-44"><label htmlFor="signup-range" className="sr-only">Show signups from</label><select id="signup-range" value={range} onChange={(e) => setRange(e.target.value)} className={field}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="all">All time</option></select></div>
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
        {list.map((m) => {
          const step = signupStep(m, api.report);
          const staff = m.group === "staff";
          const text = staff ? "Staff account." : m.group === "test" ? "Looks like a test account." : step === 1 ? "Made an account but never picked a plan." : step === 2 ? `Tried ${planLabel(m.subs.find((s) => s.plan_type !== "free")?.plan_type)}, no payment found.` : m.active ? "Paid. All set." : "Paid before. " + m.line + ".";
          return (
            <section key={m.id} className="flex min-w-0 flex-col rounded-2xl border border-[#283858] bg-[#111c31] p-4">
              <div className="flex items-baseline justify-between gap-3"><h3 className="min-w-0 truncate !text-[17px] !font-bold">{show(m.name)}</h3><span className="flex-none text-sm text-[#9dafc8]">{ago(m.joined)}</span></div>
              <div className="mt-3 grid grid-cols-3 gap-1.5">{["Account", "Plan", "Paid"].map((s, i) => <span key={s}><span className={`block h-1.5 rounded-full ${i < step ? "bg-[#8fd6a8]" : "bg-[#2f4168]"}`} /><span className={`mt-1 block text-[13px] ${i < step ? "text-[#e9eff7]" : "text-[#9dafc8]"}`}>{s}</span></span>)}</div>
              <p className="mb-4 mt-3 flex-1 text-[15px] leading-relaxed text-[#b4c3d8]">{text}</p>
              <div className="flex gap-2">
                {step < 3 && !staff && m.group !== "test" && m.email && <a className={`${secondary} flex-1`} href={mailto(m.email, "Pick your MetsXMFanZone plan", `Hi ${m.name.split(" ")[0]},\n\nThanks for signing up for MetsXMFanZone. To start watching, pick a plan here:\n\nhttps://www.metsxmfanzone.com/plans\n\nAny trouble, just reply and we'll help.\n\nAnthony\nMetsXMFanZone`)}>Email plans</a>}
                <button type="button" className={`${secondary} flex-1`} onClick={() => onOpen(m.id)}>Open</button>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function Billing({ api, show, onOpen }: { api: MembersApi; show: Show; onOpen: (id: string) => void }) {
  const active = (api.report?.items || []).filter((i) => i.paypal_status === "ACTIVE");
  const soon = active.filter((i) => i.next_billing && new Date(i.next_billing).getTime() < Date.now() + 31 * DAY).sort((a, b) => a.next_billing!.localeCompare(b.next_billing!));
  const past = (api.report?.items || []).filter((i) => i.last_payment).sort((a, b) => b.last_payment!.localeCompare(a.last_payment!)).slice(0, 12);
  const byHand = api.members.filter((m) => m.active && m.group === "paying" && m.current && !m.current.paypal_subscription_id);
  const extra = new Set(api.issues.filter((i) => i.key.startsWith("twice:")).map((i) => i.key.slice(6)));
  const row = (key: string, id: string | null, name: string, sub: string, amount: string) => (
    <li key={key} className="border-b border-[#1d2a45]"><button type="button" disabled={!id} onClick={() => id && onOpen(id)} className="flex min-h-[62px] w-full items-center justify-between gap-3 text-left">
      <span className="min-w-0"><span className="block truncate text-base font-semibold">{show(name)}</span><span className="block text-sm text-[#9dafc8]">{sub}</span></span><span className="flex-none text-base font-semibold tabular-nums">{amount}</span></button></li>
  );
  const who = (i: (typeof active)[number]) => api.members.find((m) => m.id === i.member_id)?.name || i.member_name || i.member_email || "Unknown";
  if (!api.report) return (
    <div className="py-12 text-center text-[#b4c3d8]">{api.checking ? <><Loader2 className="mx-auto h-7 w-7 animate-spin" /><p className="mt-3 text-[15px]">Asking PayPal</p></> : <><p className="text-[15px]">PayPal didn't answer, so billing can't be shown.</p><button type="button" className={`${secondary} mt-4`} onClick={api.checkPayPal}>Try again</button></>}</div>
  );
  return (
    <div className="space-y-6">
      <div><p className="text-[15px] text-[#b4c3d8]">PayPal will charge in the next 31 days</p><p className="mt-0.5 text-[40px] font-bold leading-tight tabular-nums">{money(soon.reduce((n, i) => n + Number(i.price || 0), 0))}</p>
        <p className="mt-1 text-sm text-[#9dafc8]">{soon.length} {soon.length === 1 ? "charge" : "charges"} from {new Set(soon.map((i) => i.member_id || i.paypal_id)).size} members{extra.size ? `, including ${extra.size} double ${extra.size === 1 ? "charge" : "charges"}` : ""}</p></div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="!p-0"><h2 className="mb-1 !text-[17px] !font-bold">Coming up</h2><ul>{soon.map((i) => row(i.paypal_id, i.member_id, who(i), `${shortDate(i.next_billing)}${extra.has(i.paypal_id) ? ", extra plan" : ""}`, money(i.price)))}</ul>{!soon.length && <p className="py-4 text-[15px] text-[#b4c3d8]">No PayPal charges coming up.</p>}
          {byHand.length > 0 && <><h2 className="mb-1 mt-6 !text-[17px] !font-bold">Paid outside PayPal</h2><ul>{byHand.map((m) => row(m.id, m.id, m.name, `${m.planLabel}, good until ${shortDate(paidThrough(m.current!)) || "you end it"}`, money(m.current!.last_payment_amount || m.current!.amount)))}</ul></>}</section>
        <section className="!p-0"><h2 className="mb-1 !text-[17px] !font-bold">Last PayPal payment from each plan</h2><ul>{past.map((i) => row(i.paypal_id, i.member_id, who(i), `${shortDate(i.last_payment)}${i.paypal_status === "ACTIVE" ? "" : ", plan stopped since"}`, money(i.price)))}</ul></section>
      </div>
    </div>
  );
}

function Members() {
  const api = useMembers();
  const pc = useIsPC();
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") as Tab) || (params.get("id") ? "accounts" : "fix");
  const id = params.get("id");
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<Group | "all">("all");
  const [hide, setHide] = useState(() => { try { return localStorage.getItem(HIDE_KEY) === "1"; } catch { return false; } });
  const listScroll = useRef(0);
  const show: Show = (v, kind = "name") => (!hide ? v : kind === "email" ? maskEmail(v) : maskSensitiveField(v));
  const member = api.members.find((m) => m.id === id) || null;
  const open = (next: string) => { if (!id) listScroll.current = window.scrollY; setParams({ tab: "accounts", id: next }, { replace: pc && !!id }); };
  const close = () => setParams({ tab: "accounts" }, { replace: true });
  useEffect(() => { if (!pc) window.scrollTo(0, id ? 0 : listScroll.current); }, [id, pc]);

  const issuesFor = (m: Member) => api.issues.filter((i) => i.memberId === m.id);
  const count = new Set(api.issues.map((i) => i.memberId || i.key)).size;
  const more = hubItems(ADMIN_HUBS.find((h) => h.key === "members")!).filter((i) => i.url !== "/admin/user-management");

  if (!pc && id && !api.loading && member) return <AccountPanel m={member} api={api} issues={issuesFor(member)} show={show} onBack={close} />;

  return (
    <div className="text-[#e9eff7]">
      <div className="flex items-center justify-between gap-2">
        <h1 className="hidden !text-3xl sm:block">Members</h1>
        <p className="text-[15px] text-[#b4c3d8] sm:hidden">{api.members.length} accounts, {api.members.filter((m) => m.group === "paying").length} paying</p>
        <div className="flex gap-2">
          <button type="button" aria-pressed={hide} aria-label={hide ? "Show names" : "Hide names"} title={hide ? "Show names" : "Hide names, for when you're sharing your screen"} className={`${secondary} !px-3`} onClick={() => { const v = !hide; setHide(v); try { localStorage.setItem(HIDE_KEY, v ? "1" : "0"); } catch { /* not saved */ } }}>{hide ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><button type="button" aria-label="More member pages" className={`${secondary} !px-3`}><MoreHorizontal className="h-5 w-5" /></button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60 bg-popover">
              <DropdownMenuItem className="min-h-11 text-[15px]" onClick={() => setParams({ tab: "staff" })}>Staff and roles</DropdownMenuItem>
              {more.map((i) => <DropdownMenuItem key={i.url} asChild className="min-h-11 text-[15px]"><Link to={i.url}><i.icon className="mr-3 h-[18px] w-[18px]" />{i.title}</Link></DropdownMenuItem>)}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <nav aria-label="Members sections" className="-mx-4 mb-5 mt-2 grid grid-cols-4 border-b border-[#283858] px-2 sm:mx-0 sm:flex sm:gap-8 sm:px-0">
        {TABS.map(([key, label]) => {
          const on = tab === key;
          return (
            <button key={key} type="button" aria-current={on ? "page" : undefined} onClick={() => setParams({ tab: key })} className={`relative min-h-12 whitespace-nowrap text-[15px] font-semibold sm:text-base ${on ? "text-white" : "text-[#b4c3d8] hover:text-white"}`}>
              {label}{key === "fix" && count > 0 && <span className="ml-1.5 inline-block min-w-5 rounded-full bg-[#ff5910] px-1.5 text-xs font-bold leading-5 text-[#0b1220]">{count}</span>}
              {on && <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-full bg-[#ff5910]" />}
            </button>
          );
        })}
      </nav>

      {api.loading ? <div className="grid min-h-[240px] place-items-center"><Loader2 className="h-8 w-8 animate-spin text-[#ff7a3d]" aria-label="Loading accounts" /></div>
        : api.loadError ? <div className="py-12 text-center"><p className="text-[15px] text-[#b4c3d8]">The accounts didn't load. Sign in again if this keeps happening.</p><button type="button" className={`${secondary} mt-4`} onClick={api.reload}>Try again</button></div>
        : tab === "signups" ? <Signups api={api} show={show} onOpen={open} />
        : tab === "billing" ? <Billing api={api} show={show} onOpen={open} />
        : tab === "staff" ? <RolesTab />
        : tab === "accounts" ? (
          <div className="items-start gap-6 lg:flex">
            <div className="min-w-0 flex-1"><AccountList api={api} show={show} selected={id} onOpen={open} query={query} setQuery={setQuery} group={group} setGroup={setGroup} /></div>
            {pc && <aside aria-label="Selected account" className="w-[360px] flex-none rounded-2xl border border-[#283858] bg-[#0e1829] p-5">
              {member ? <AccountPanel m={member} api={api} issues={issuesFor(member)} show={show} /> : <p className="py-16 text-center text-[15px] text-[#b4c3d8]">Pick an account to see its plan, payments and history.</p>}
            </aside>}
          </div>
        ) : <FixList api={api} show={show} onOpen={open} />}
    </div>
  );
}

const UserManagement = () => <AskProvider><Members /></AskProvider>;
export default UserManagement;
