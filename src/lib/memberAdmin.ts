// Turns raw membership records into what the admin Members screen shows:
// one current plan per person, a plain "what's going on" line, and a list of problems to fix.
// Pure functions only, so they can be tested without a browser.
import { bestPlanRow, isPlanRowActive } from "@/lib/bestPlan";
import { findBots, type BotPost } from "@/lib/botSignals";

export interface SubRow {
  id: string;
  user_id: string;
  plan_type: string;
  status: string;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
  amount: number | null;
  payment_method: string | null;
  last_payment_date: string | null;
  last_payment_amount: number | null;
  total_payments_received: number | null;
  paypal_subscription_id: string | null;
  cancellation_status: string | null;
}

export interface PayPalItem {
  paypal_id: string;
  paypal_status: string;
  plan_name: string | null;
  price: string | null;
  last_payment: string | null;
  next_billing: string | null;
  failed_payments: number;
  member_id: string | null;
  member_name: string | null;
  member_email: string | null;
  on_site: boolean;
  billed_twice?: boolean;
  issue: string | null;
}

export interface PayPalReport {
  generated_at: string;
  transactions_available: boolean;
  items: PayPalItem[];
}

export type Tone = "bad" | "warn" | "ok" | "mute";
export type Group = "paying" | "nopayment" | "noplan" | "trial" | "staff" | "test";

export interface Member {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  joined: string;
  roles: string[];
  subs: SubRow[]; // newest first
  current: SubRow | null; // best active row, else newest
  active: boolean;
  planLabel: string;
  group: Group;
  line: string;
  tone: Tone;
  cancellations: number;
  limited: boolean;
}

export type FixAction =
  | { type: "stop_row"; rowId: string; label: string; confirmTitle: string; confirmBody: string }
  | { type: "reactivate_row"; rowId: string; until: string | null; label: string; confirmTitle: string; confirmBody: string }
  | { type: "restore"; rowId: string; label: string; confirmTitle: string; confirmBody: string }
  | { type: "email"; label: string; subject: string; body: string }
  | { type: "paypal"; paypalId: string; label: string }
  | { type: "real_person"; label: string };

export interface Issue {
  key: string;
  memberId: string | null;
  kind: string;
  tone: "bad" | "warn";
  name: string;
  what: string;
  action: FixAction | null;
}

const DAY = 86_400_000;
export const PLAN_LABEL: Record<string, string> = {
  weekly: "Weekly", premium: "Monthly", annual: "Yearly", trial: "Trial", free: "No plan", ny_sports: "NY Sports",
};
const PAID = ["weekly", "premium", "annual"];
export const planLabel = (p?: string | null) => PLAN_LABEL[p || "free"] || p || "No plan";

export const shortDate = (v?: string | Date | null) => {
  if (!v) return "";
  const d = new Date(v);
  const sameYear = Math.abs(d.getTime() - Date.now()) < 330 * DAY;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) });
};

export const money = (v: number | string | null | undefined) => `$${Number(v || 0).toFixed(2)}`;

const isStaff = (roles: string[]) => roles.some((r) => r === "admin" || r === "writer" || r === "moderator");
const isTest = (email: string) =>
  /@(mailinator\.com|ghostmail\.dev|example\.com)$|^(demo|test)[^@]*@|^testfan/i.test(email);

/** How long the last payment covers, for plans paid outside PayPal with no end date. */
export function paidThrough(row: SubRow): Date | null {
  if (row.end_date) return new Date(row.end_date);
  const from = row.last_payment_date || row.start_date;
  if (!from) return null;
  const d = new Date(from);
  if (row.plan_type === "annual") d.setFullYear(d.getFullYear() + 1);
  else if (row.plan_type === "premium") d.setMonth(d.getMonth() + 1);
  else if (row.plan_type === "weekly") d.setDate(d.getDate() + 7);
  else return null;
  return d;
}

export function buildMembers(
  profiles: { id: string; email: string | null; full_name: string | null; phone_number: string | null; created_at: string | null }[],
  subs: SubRow[],
  roles: { user_id: string; role: string }[],
  activity: { user_id: string; action: string; created_at: string }[],
  report: PayPalReport | null,
  now = new Date(),
): Member[] {
  const live = new Map((report?.items || []).map((i) => [i.paypal_id, i]));
  return profiles.map((p) => {
    const mine = subs.filter((s) => s.user_id === p.id).sort((a, b) => b.created_at.localeCompare(a.created_at));
    const main = mine.filter((s) => s.plan_type !== "ny_sports");
    const current = bestPlanRow(main) || null;
    const active = !!current && isPlanRowActive(current, now) && current.plan_type !== "free";
    const myRoles = roles.filter((r) => r.user_id === p.id).map((r) => r.role).filter((r) => r !== "user");
    const email = p.email || "";

    const events = activity.filter((a) => a.user_id === p.id).sort((a, b) => b.created_at.localeCompare(a.created_at));
    const restored = events.find((e) => e.action === "access_restored")?.created_at;
    const cancellations = events.filter((e) => e.action !== "access_restored" && (!restored || e.created_at > restored)).length;

    let group: Group = "noplan", line = "Never picked a plan", tone: Tone = "mute";
    const staff = isStaff(myRoles);
    if (active && current) {
      const pp = current.paypal_subscription_id ? live.get(current.paypal_subscription_id) : undefined;
      const through = paidThrough(current);
      if (current.plan_type === "trial") {
        group = "trial"; line = current.end_date ? `Trial ends ${shortDate(current.end_date)}` : "On a trial";
      } else if (current.status === "cancelled") {
        group = "paying"; line = `Cancelled, can watch until ${shortDate(current.end_date)}`;
      } else if (through && through.getTime() < now.getTime() && !(pp?.paypal_status === "ACTIVE")) {
        group = "nopayment"; line = "No payment found"; tone = "warn";
      } else {
        group = "paying"; tone = "ok";
        line = through ? `${current.paypal_subscription_id ? "Renews" : "Paid until"} ${shortDate(through)}` : "Active";
      }
    } else if (main.some((s) => s.status === "pending")) {
      line = "Started checkout, didn't finish";
    } else {
      const last = main.find((s) => s.plan_type !== "free");
      if (last) line = `${planLabel(last.plan_type)} ended${last.end_date ? ` ${shortDate(last.end_date)}` : ""}`;
    }
    if (staff) { group = "staff"; tone = "mute"; line = myRoles.includes("admin") ? "Admin, full access" : `Staff${active ? "" : ", no plan"}`; }
    else if (!active && isTest(email)) { group = "test"; line = "Looks like a test account"; }

    return {
      id: p.id, name: p.full_name?.trim() || email.split("@")[0] || "No name", email, phone: p.phone_number,
      joined: p.created_at || "", roles: myRoles, subs: mine, current, active,
      planLabel: active && current ? planLabel(current.plan_type) : staff ? (myRoles.includes("admin") ? "Admin" : myRoles.includes("writer") ? "Writer" : "Moderator") : "No plan",
      group, line, tone, cancellations, limited: cancellations > 2,
    };
  });
}

/** Accounts that act like bots. Ones you already marked as real people are left out. */
export function findBotIssues(members: Member[], posts: BotPost[], cleared: string[]): Issue[] {
  const found = findBots(members.map((m) => ({ id: m.id, name: m.name, email: m.email, joined: m.joined, paying: m.group === "paying", staff: m.group === "staff" })), posts);
  return members.filter((m) => found.has(m.id)).map((m) => ({ m, why: found.get(m.id)! }))
    .filter(({ m, why }) => !cleared.includes(`${m.id}:${why.length}`))
    .map(({ m, why }) => ({
      key: `bot:${m.id}:${why.length}`, memberId: m.id, kind: "Might be a bot", tone: "warn" as const, name: m.name,
      what: `This account ${why.join(", and ")}. Open it to look closer or delete it.`,
      action: { type: "real_person" as const, label: "It's a real person" },
    }));
}

export function findIssues(members: Member[], report: PayPalReport | null, now = new Date()): Issue[] {
  const out: Issue[] = [];
  const byId = new Map(members.map((m) => [m.id, m]));
  const rowFor = (paypalId: string) => {
    for (const m of members) for (const s of m.subs) if (s.paypal_subscription_id === paypalId) return s;
    return null;
  };
  const stillCharging = new Set((report?.items || []).filter((i) => i.paypal_status === "ACTIVE" && i.member_id).map((i) => i.member_id!));
  const handledRows = new Set<string>();

  // 1. Billed twice: keep the plan that runs longest, offer to stop each extra one.
  const doubled = new Map<string, PayPalItem[]>();
  for (const i of report?.items || []) {
    if (i.billed_twice && i.paypal_status === "ACTIVE" && i.member_id) doubled.set(i.member_id, [...(doubled.get(i.member_id) || []), i]);
  }
  for (const [memberId, items] of doubled) {
    const sorted = [...items].sort((a, b) => (b.next_billing || "").localeCompare(a.next_billing || ""));
    const keep = sorted[0];
    for (const extra of sorted.slice(1)) {
      const row = rowFor(extra.paypal_id);
      const name = byId.get(memberId)?.name || extra.member_name || extra.member_email || "Unknown member";
      out.push({
        key: `twice:${extra.paypal_id}`, memberId, kind: "Billed twice", tone: "bad", name,
        what: `PayPal charges ${items.length} plans: ${items.map((i) => money(i.price)).join(" and ")}. The extra one charges again ${shortDate(extra.next_billing) || "soon"}.`,
        action: row
          ? {
              type: "stop_row", rowId: row.id, label: "Stop the extra plan", confirmTitle: `Stop ${name}'s extra plan?`,
              confirmBody: `PayPal will stop charging ${money(extra.price)} (${extra.paypal_id}). ${name} keeps the other plan, ${money(keep.price)} (${keep.paypal_id}), and keeps watching. Nothing is refunded.`,
            }
          : { type: "paypal", paypalId: extra.paypal_id, label: "Stop it in PayPal" },
      });
    }
  }

  // 2. What PayPal says compared with the site.
  for (const i of report?.items || []) {
    const row = rowFor(i.paypal_id);
    const m = i.member_id ? byId.get(i.member_id) : undefined;
    const name = m?.name || i.member_name || i.member_email || "Unknown subscriber";
    if (i.issue === "not_on_site") {
      out.push({
        key: `unknown:${i.paypal_id}`, memberId: m?.id || null, kind: "Paying, not on the site", tone: "bad", name,
        what: `PayPal charges ${money(i.price)}, but the site has no record of this plan.`,
        action: { type: "paypal", paypalId: i.paypal_id, label: "Look it up in PayPal" },
      });
    } else if (i.issue === "charging_but_site_ended" && row) {
      if (m?.active && m.group !== "nopayment") continue; // another plan already covers them; billed twice covers the rest
      const until = i.next_billing ? new Date(new Date(i.next_billing).getTime() + DAY).toISOString() : null;
      out.push({
        key: `locked:${i.paypal_id}`, memberId: m?.id || null, kind: "Paying but locked out", tone: "bad", name,
        what: `PayPal still charges ${money(i.price)}, but the site ended their ${planLabel(row.plan_type)} plan.`,
        action: {
          type: "reactivate_row", rowId: row.id, until, label: `Turn ${planLabel(row.plan_type)} back on`, confirmTitle: `Turn ${name}'s plan back on?`,
          confirmBody: `They can watch again${until ? ` until ${shortDate(until)}, and it renews with PayPal` : ""}.`,
        },
      });
    } else if (i.issue === "site_active_but_paypal_stopped" && row && m && !isStaff(m.roles)) {
      if (stillCharging.has(m.id)) {
        handledRows.add(row.id);
        out.push({
          key: `old:${row.id}`, memberId: m.id, kind: "Old plan still on", tone: "warn", name,
          what: `An old ${planLabel(row.plan_type)} plan was never switched off. Their paid plan isn't affected.`,
          action: {
            type: "stop_row", rowId: row.id, label: "Clear the old plan", confirmTitle: `Clear ${name}'s old plan?`,
            confirmBody: `This ends the leftover ${planLabel(row.plan_type)} record. Their paid plan stays on.`,
          },
        });
      }
    }
  }

  // 3. Watching without paying, limited accounts.
  for (const m of members) {
    if (m.group === "nopayment" && m.current && !handledRows.has(m.current.id)) {
      const since = m.current.last_payment_date || m.current.start_date;
      out.push({
        key: `free:${m.current.id}`, memberId: m.id, kind: "Watching without paying", tone: "warn", name: m.name,
        what: `On ${planLabel(m.current.plan_type)} with no payment found since ${shortDate(since) || "they joined"}.`,
        action: m.email ? {
          type: "email", label: "Email about payment", subject: "Your MetsXMFanZone plan",
          body: `Hi ${m.name.split(" ")[0]},\n\nThanks for being part of MetsXMFanZone. Your ${planLabel(m.current.plan_type)} plan is still on, but we don't see a current payment for it. To keep watching, please pick a plan here:\n\nhttps://www.metsxmfanzone.com/plans\n\nIf you think this is a mistake, just reply and we'll sort it out.\n\nAnthony\nMetsXMFanZone`,
        } : null,
      });
    }
    if (m.limited && m.current) {
      out.push({
        key: `limited:${m.id}`, memberId: m.id, kind: "Access limited", tone: "warn", name: m.name,
        what: `Cancelled ${m.cancellations} times, so the site blocks paid access even if they buy again.`,
        action: { type: "restore", rowId: m.current.id, label: "Let them back in", confirmTitle: `Lift the limit for ${m.name}?`, confirmBody: "They can use a paid plan again. They still have to pay for one." },
      });
    }
  }
  const order = { bad: 0, warn: 1 };
  return out.sort((a, b) => order[a.tone] - order[b.tone]);
}

export type HistoryItem = { at: string; text: string; tone: Tone };

const METHOD: Record<string, string> = { paypal: "on PayPal", trial: "as a trial", cash: "paid in cash", bank_transfer: "by bank transfer", manual: "added by you", writer_comp: "free for writers", stripe: "on Stripe" };
const ACTION: Record<string, string> = {
  trial_granted: "You gave them a trial", plan_changed: "You changed their plan", payment_recorded: "Payment recorded",
  auto_terminated: "Plan switched off, payment missed", manually_activated: "You turned their plan on", extended: "You added days",
  subscription_extended: "You added days", status_changed: "You changed their status", membership_cancelled: "They cancelled",
  paypal_stopped_by_admin: "You stopped a PayPal plan", access_restored: "You lifted the access limit",
  payment_warning_sent: "Payment reminder sent", email_sent_expired: "Told their plan ended",
};

/** Plain-language history of one account, newest first. */
export function buildHistory(m: Member, activity: { action: string; created_at: string; details?: any }[], report: PayPalReport | null): HistoryItem[] {
  const items: HistoryItem[] = [];
  if (m.joined) items.push({ at: m.joined, text: "Account created", tone: "ok" });
  for (const s of m.subs) {
    if (s.plan_type === "free") continue;
    const how = s.paypal_subscription_id ? "on PayPal" : METHOD[s.payment_method || ""] || "";
    items.push({ at: s.created_at, text: `${planLabel(s.plan_type)} started${how ? ` ${how}` : ""}`, tone: "ok" });
    const pp = report?.items.find((i) => i.paypal_id === s.paypal_subscription_id);
    if (pp?.last_payment) items.push({ at: pp.last_payment, text: `PayPal payment, ${money(pp.price)}`, tone: "ok" });
  }
  for (const a of activity) {
    const text = ACTION[a.action];
    if (!text) continue;
    const amt = a.action === "payment_recorded" && a.details?.amount ? `, ${money(a.details.amount)}` : "";
    items.push({ at: a.created_at, text: text + amt, tone: /terminated|cancelled|stopped|expired|warning/.test(a.action) ? "bad" : "ok" });
  }
  return items.sort((a, b) => b.at.localeCompare(a.at));
}

/** Steps a new account has finished: 1 = account made, 2 = picked a plan, 3 = paid. */
export function signupStep(m: Member, report: PayPalReport | null): 1 | 2 | 3 {
  const plans = m.subs.filter((s) => PAID.includes(s.plan_type));
  const paid = plans.some((s) =>
    (s.total_payments_received || 0) > 0 || !!s.last_payment_date ||
    (s.status !== "pending" && !!s.paypal_subscription_id && !!report?.items.find((i) => i.paypal_id === s.paypal_subscription_id)?.last_payment));
  if (paid) return 3;
  return m.subs.some((s) => s.plan_type !== "free") ? 2 : 1;
}

export const mailto = (to: string, subject: string, body: string) =>
  `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
