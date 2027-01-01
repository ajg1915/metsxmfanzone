import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { buildHistory, mailto, money, planLabel, shortDate, type Issue, type Member } from "@/lib/memberAdmin";
import type { MembersApi } from "./useMembers";
import { FixButton } from "./FixList";
import { field, primary, secondary, toneDot, toneText, useAsk } from "./ui";

type Form = "plan" | "days" | "payment" | "staff" | null;

export function AccountPanel({ m, api, issues, show, onBack }: {
  m: Member; api: MembersApi; issues: Issue[]; show: (v: string, kind?: "name" | "email") => string; onBack?: () => void;
}) {
  const ask = useAsk();
  const [form, setForm] = useState<Form>(null);
  const [activity, setActivity] = useState<{ action: string; created_at: string; details?: any }[]>([]);
  const [days, setDays] = useState("30");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [notes, setNotes] = useState("");
  const [showAll, setShowAll] = useState(false);
  const busy = api.busy !== null;

  useEffect(() => { setForm(null); setShowAll(false); setNotes(""); setAmount(""); setActivity([]); }, [m.id]);
  useEffect(() => {
    let off = false;
    supabase.from("subscription_activity").select("action, created_at, details").eq("user_id", m.id).order("created_at", { ascending: false }).limit(60)
      .then(({ data }) => { if (!off) setActivity(data || []); });
    return () => { off = true; };
  }, [m]);

  const history = useMemo(() => buildHistory(m, activity, api.report), [m, activity, api.report]);
  const pp = api.report?.items.find((i) => i.paypal_id === m.current?.paypal_subscription_id);
  const name = show(m.name);
  const isMe = m.id === api.me;

  const access = m.roles.includes("admin") ? "Can watch everything."
    : m.limited ? "Paid access is blocked after too many cancellations."
    : !m.active ? "Can't watch streams."
    : m.current?.plan_type === "trial" ? "Can browse the site. Streams are preview only."
    : m.current?.plan_type === "weekly" ? "Can watch Mets and Spring Training streams. No Premium Games."
    : "Can watch everything, including Premium Games.";
  const pays = !m.active || !m.current ? m.line + "."
    : pp?.paypal_status === "ACTIVE" ? `${money(pp.price)} on PayPal, charges again ${shortDate(pp.next_billing)}.`
    : m.line + ".";

  const choosePlan = async (plan: string, d?: number) => {
    const warn = api.hasPayPal(m);
    const label = plan === "trial" ? `a ${d}-day trial` : planLabel(plan);
    const ok = await ask({
      title: `Put ${name} on ${label}?`,
      body: warn ? "They pay through PayPal now. That PayPal plan is cancelled first, so they aren't charged for it again. The new plan is not billed by PayPal."
        : plan === "trial" ? "Streams stay preview only during a trial." : "This turns the plan on by hand. PayPal does not charge them for it.",
      yes: `Turn on ${plan === "trial" ? "trial" : label}`,
    });
    if (ok && await api.setPlan(m, plan, d)) setForm(null);
  };

  const toggle = (f: Form) => setForm(form === f ? null : f);
  const act = (f: Form) => `${secondary} ${form === f ? "!border-[#ff5910] bg-[#ff5910]/10" : ""}`;

  return (
    <div className="space-y-4 text-[#e9eff7]">
      {onBack && (
        <button type="button" onClick={onBack} className="-ml-2 inline-flex min-h-11 items-center gap-1 pr-3 text-base font-semibold"><ChevronLeft className="h-6 w-6" />All accounts</button>
      )}
      <div>
        <div className="flex items-center gap-2"><h2 className="break-words !text-2xl !font-bold leading-tight">{name}</h2>{busy && <Loader2 className="h-5 w-5 animate-spin text-[#9dafc8]" />}</div>
        <p className="mt-0.5 break-all text-[15px] text-[#b4c3d8]">{show(m.email, "email")}{m.phone ? `, ${show(m.phone)}` : ""}</p>
      </div>

      <section className="rounded-2xl border border-[#283858] bg-[#111c31] p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="!text-xl !font-bold">{m.planLabel}</h3>
          <span className={`text-[15px] font-semibold ${m.active ? toneText[m.tone === "warn" ? "warn" : "ok"] : toneText.mute}`}>{m.active ? (m.tone === "warn" ? "On, not paid" : "Active") : m.group === "staff" ? "Staff" : "Off"}</span>
        </div>
        <p className="mt-1 text-[15px] leading-relaxed text-[#b4c3d8]">{pays} {access}</p>
        {issues.map((i) => (
          <div key={i.key} className="mt-4 border-t border-[#283858] pt-4">
            <p className="mb-3 text-[15px] leading-relaxed"><strong className={toneText[i.tone]}>{i.kind}.</strong> {i.what}</p>
            <FixButton issue={i} member={m} api={api} className="w-full" />
          </div>
        ))}
      </section>

      <div className="grid grid-cols-2 gap-2">
        <button type="button" aria-expanded={form === "plan"} className={act("plan")} onClick={() => toggle("plan")}>Change plan</button>
        <button type="button" aria-expanded={form === "days"} className={act("days")} onClick={() => toggle("days")} disabled={!m.current}>Add days</button>
        <button type="button" aria-expanded={form === "payment"} className={act("payment")} onClick={() => toggle("payment")} disabled={!m.current}>Record payment</button>
        <button type="button" className={secondary} disabled={busy || !m.email} onClick={async () => {
          if (await ask({ title: "Send a reset link?", body: `${name} gets an email with a link to choose a new password.`, yes: "Send link" })) api.resetPassword(m);
        }}>Reset password</button>
      </div>

      {form === "plan" && (
        <section className="space-y-2 rounded-2xl border border-[#283858] bg-[#111c31] p-4">
          <h3 className="!text-base !font-bold">Put them on</h3>
          <div className="grid grid-cols-2 gap-2">
            {(["weekly", "premium", "annual"] as const).map((p) => (
              <button key={p} type="button" disabled={busy} className={secondary} onClick={() => choosePlan(p)}>{planLabel(p)} {money(api.plans[p].price)}</button>
            ))}
            <button type="button" disabled={busy} className={secondary} onClick={() => choosePlan("trial", 7)}>7-day trial</button>
          </div>
          {m.active && !m.roles.includes("admin") && (
            <button type="button" disabled={busy} className={`${secondary} w-full !text-[#ff9b9b]`} onClick={async () => {
              if (await ask({ title: `Cancel ${name}'s plan?`, body: "PayPal stops charging them. The account stays, and they can watch until the time they already paid for ends.", yes: "Cancel plan", danger: true }) && await api.cancelPlan(m)) setForm(null);
            }}>Cancel their plan</button>
          )}
        </section>
      )}
      {form === "days" && (
        <form className="space-y-3 rounded-2xl border border-[#283858] bg-[#111c31] p-4" onSubmit={async (e) => {
          e.preventDefault();
          const n = parseInt(days, 10);
          if (n >= 1 && n <= 3650 && await api.addDays(m, n)) setForm(null);
        }}>
          <label htmlFor="add-days" className="block text-[15px] font-semibold">Days to add</label>
          <input id="add-days" type="number" inputMode="numeric" min={1} max={3650} required value={days} onChange={(e) => setDays(e.target.value)} className={field} />
          <p className="text-sm text-[#9dafc8]">{api.hasPayPal(m) ? "PayPal still charges on its usual date." : "Counts from the day their plan ends, or from today if it's over."}</p>
          <button type="submit" disabled={busy} className={`${primary} w-full`}>Add {days || 0} days</button>
        </form>
      )}
      {form === "payment" && (
        <form className="space-y-3 rounded-2xl border border-[#283858] bg-[#111c31] p-4" onSubmit={async (e) => {
          e.preventDefault();
          const n = parseFloat(amount);
          if (n > 0 && await api.recordPayment(m, n, method, notes)) setForm(null);
        }}>
          <label htmlFor="pay-amount" className="block text-[15px] font-semibold">Amount they paid you</label>
          <input id="pay-amount" type="number" inputMode="decimal" step="0.01" min="0.01" required placeholder="9.99" value={amount} onChange={(e) => setAmount(e.target.value)} className={field} />
          <label htmlFor="pay-method" className="block text-[15px] font-semibold">How</label>
          <select id="pay-method" value={method} onChange={(e) => setMethod(e.target.value)} className={field}>
            <option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="paypal">PayPal, sent by hand</option><option value="other">Other</option>
          </select>
          <label htmlFor="pay-notes" className="block text-[15px] font-semibold">Note (optional)</label>
          <input id="pay-notes" value={notes} onChange={(e) => setNotes(e.target.value)} className={field} />
          <p className="text-sm text-[#9dafc8]">This only keeps a record. It doesn't charge anyone.</p>
          <button type="submit" disabled={busy} className={`${primary} w-full`}>Record payment</button>
        </form>
      )}

      <section className="!p-0">
        <h3 className="mb-3 !text-[17px] !font-bold">How this account got here</h3>
        <ol>
          {(showAll ? history : history.slice(0, 7)).map((h, i, a) => (
            <li key={`${h.at}${h.text}${i}`} className="flex gap-3">
              <span aria-hidden="true" className="flex w-3 flex-none flex-col items-center pt-1.5"><span className={`h-2.5 w-2.5 flex-none rounded-full ${toneDot[h.tone]}`} />{i < a.length - 1 && <span className="mt-1 w-0.5 flex-1 bg-[#283858]" />}</span>
              <span className="min-w-0 flex-1 pb-4 text-[15px] leading-snug">{h.text}</span>
              <span className="flex-none text-sm text-[#9dafc8]">{shortDate(h.at)}</span>
            </li>
          ))}
        </ol>
        {history.length > 7 && <button type="button" className="min-h-11 text-[15px] font-semibold text-[#ffb08a]" onClick={() => setShowAll(!showAll)}>{showAll ? "Show less" : `Show all ${history.length}`}</button>}
      </section>

      {form === "staff" && (
        <section className="space-y-2 rounded-2xl border border-[#283858] bg-[#111c31] p-4">
          <h3 className="!text-base !font-bold">Staff roles</h3>
          {([["writer", "Writes articles, gets a free year"], ["moderator", "Moderates the community"], ["admin", "Full control of this admin"]] as const).map(([role, hint]) => {
            const has = m.roles.includes(role);
            return (
              <div key={role} className="flex items-center justify-between gap-3 py-1">
                <span><span className="block text-[15px] font-semibold capitalize">{role}</span><span className="block text-sm text-[#9dafc8]">{hint}</span></span>
                <button type="button" disabled={busy || (isMe && role === "admin")} className={secondary} onClick={async () => {
                  const ok = role !== "admin" || await ask({
                    title: has ? `Remove ${name} as admin?` : `Make ${name} an admin?`,
                    body: has ? "They lose access to this admin right away." : "They'll be able to see every member, change plans and delete accounts.",
                    yes: has ? "Remove admin" : "Make admin", danger: true,
                  });
                  if (ok) api.toggleRole(m, role);
                }}>{has ? "Remove" : "Add"}</button>
              </div>
            );
          })}
        </section>
      )}

      <div className="flex items-center justify-between gap-3 border-t border-[#283858] pt-2">
        <button type="button" aria-expanded={form === "staff"} className="min-h-11 text-[15px] font-semibold text-[#c5d1e2]" onClick={() => toggle("staff")}>Staff roles</button>
        {m.email && <a className="inline-flex min-h-11 items-center text-[15px] font-semibold text-[#c5d1e2]" href={mailto(m.email, "MetsXMFanZone", "")}>Email</a>}
        {!isMe && (
          <button type="button" disabled={busy} className="min-h-11 text-[15px] font-semibold text-[#ff9b9b]" onClick={async () => {
            if (await ask({ title: `Delete ${name}'s account?`, body: `${api.hasPayPal(m) ? "PayPal billing is cancelled first. " : ""}Their login, plan and history are removed for good. This can't be undone.`, yes: "Delete for good", danger: true }) && await api.deleteAccount(m)) onBack?.();
          }}>Delete account</button>
        )}
      </div>
    </div>
  );
}
