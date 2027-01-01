import { AlertTriangle, Bot, CheckCircle2, Clock, Loader2, Lock } from "lucide-react";
import { mailto, type Issue, type Member } from "@/lib/memberAdmin";
import type { MembersApi } from "./useMembers";
import { primary, secondary, toneText, useAsk } from "./ui";

export function FixButton({ issue, member, api, className = "" }: { issue: Issue; member?: Member; api: MembersApi; className?: string }) {
  const ask = useAsk();
  const a = issue.action;
  if (!a) return null;
  const cls = `${primary} ${className}`;
  if (a.type === "email") return member?.email ? <a className={cls} href={mailto(member.email, a.subject, a.body)}>{a.label}</a> : null;
  if (a.type === "paypal") return <a className={cls} target="_blank" rel="noopener noreferrer" href={`https://www.paypal.com/billing/subscriptions/${encodeURIComponent(a.paypalId)}`}>{a.label}</a>;
  if (a.type === "real_person") return <button type="button" className={cls} onClick={() => api.fix(issue.key, issue.memberId, a)}>{a.label}</button>;
  return (
    <button type="button" className={cls} disabled={api.busy !== null} onClick={async () => {
      if (await ask({ title: a.confirmTitle, body: a.confirmBody, yes: a.label, danger: a.type === "stop_row" })) api.fix(issue.key, issue.memberId, a);
    }}>{api.busy === issue.key ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Working" /> : a.label}</button>
  );
}

const Icon = ({ kind }: { kind: string }) => {
  const C = /bot/i.test(kind) ? Bot : /locked/i.test(kind) ? Lock : /without paying|old plan/i.test(kind) ? Clock : AlertTriangle;
  return <C className="h-4 w-4" aria-hidden="true" />;
};

export function FixList({ api, show, onOpen }: { api: MembersApi; show: (v: string) => string; onOpen: (id: string) => void }) {
  const { issues, report, checking, checkError, members } = api;
  const people = new Set(issues.map((i) => i.memberId || i.key)).size;
  const when = report ? new Date(report.generated_at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : "";
  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between gap-3 pb-1">
        <div>
          <h2 className="!text-xl !font-bold">{people ? `${people} ${people === 1 ? "account needs" : "accounts need"} you` : checking ? "Checking every account" : checkError && !report ? "PayPal check didn't finish" : "Nothing to fix"}</h2>
          <p className="mt-1 text-sm text-[#9dafc8]" role="status">{checking ? "Asking PayPal who is being charged" : checkError ? "Couldn't reach PayPal. Billing problems may be missing." : report ? `Checked PayPal at ${when}` : ""}</p>
        </div>
        <button type="button" className={`${secondary} flex-none`} disabled={checking} onClick={api.checkPayPal}>{checking ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Checking" /> : "Check again"}</button>
      </div>
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        {issues.map((i) => (
          <section key={i.key} className="flex flex-col rounded-2xl border border-[#283858] bg-[#111c31] p-4">
            <p className={`flex items-center gap-2 text-sm font-bold ${toneText[i.tone]}`}><Icon kind={i.kind} />{i.kind}</p>
            <h3 className="mt-2 !text-[17px] !font-bold">{show(i.name)}</h3>
            <p className="mb-4 mt-1 flex-1 text-[15px] leading-relaxed text-[#b4c3d8]">{i.what}</p>
            <div className="flex gap-2">
              <FixButton issue={i} member={members.find((m) => m.id === i.memberId)} api={api} className="flex-1" />
              {i.memberId && <button type="button" className={secondary} onClick={() => onOpen(i.memberId!)}>Open</button>}
            </div>
          </section>
        ))}
      </div>
      {!issues.length && !checking && !checkError && (
        <div className="rounded-2xl border border-[#283858] bg-[#111c31] px-5 py-9 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-[#8fd6a8]" aria-hidden="true" />
          <p className="mt-3 text-lg font-bold">Every account matches</p>
          <p className="mt-1 text-[15px] text-[#b4c3d8]">New problems show up here when you open this page.</p>
        </div>
      )}
    </div>
  );
}
