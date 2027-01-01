import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { usePlansConfig } from "@/lib/plansConfig";
import { buildMembers, findBotIssues, findIssues, planLabel, type FixAction, type Member, type PayPalReport, type SubRow } from "@/lib/memberAdmin";

type Activity = { user_id: string; action: string; created_at: string; details?: any };

// Kept while the admin stays in the portal, so switching pages does not ask PayPal again each time.
let savedReport: PayPalReport | null = null;

const callAdmin = async (action: Record<string, unknown>) => {
  const { data, error } = await supabase.functions.invoke("ai-user-management", { body: { action } });
  const message = (data as any)?.error;
  if (error || message) throw new Error(message || "That didn't go through. Nothing was changed.");
  return data as any;
};

// Accounts marked "It's a real person" on this device.
const CLEARED_KEY = "mxf_admin_real_people";
const readCleared = (): string[] => { try { return JSON.parse(localStorage.getItem(CLEARED_KEY) || "[]"); } catch { return []; } };

const check = (r: { error: any }) => { if (r.error) throw r.error; };

export function useMembers() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { config: plans } = usePlansConfig();
  const [raw, setRaw] = useState<{ profiles: any[]; subs: SubRow[]; roles: any[]; activity: Activity[]; posts: any[] } | null>(null);
  const [cleared, setCleared] = useState<string[]>(readCleared);
  const [loadError, setLoadError] = useState(false);
  const [report, setReport] = useState<PayPalReport | null>(savedReport);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [profiles, subs, roles, activity] = await Promise.all([
        supabase.from("profiles").select("id, email, full_name, phone_number, created_at").order("created_at", { ascending: false }),
        supabase.from("subscriptions").select("id, user_id, plan_type, status, start_date, end_date, created_at, amount, payment_method, last_payment_date, last_payment_amount, total_payments_received, paypal_subscription_id, cancellation_status").order("created_at", { ascending: false }),
        supabase.from("user_roles").select("user_id, role"),
        supabase.from("subscription_activity").select("user_id, action, created_at").in("action", ["membership_cancelled", "account_cancelled_deleted", "access_restored"]),
      ]);
      [profiles, subs, roles, activity].forEach(check);
      // For the bot check only: if posts can't be read, the rest of the page still works.
      const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
      const wall = await Promise.all((["posts", "post_comments"] as const).map((t) => supabase.from(t).select("user_id, content, created_at").gte("created_at", since).order("created_at", { ascending: false }).limit(1000)));
      setRaw({ profiles: profiles.data || [], subs: (subs.data || []) as unknown as SubRow[], roles: roles.data || [], activity: (activity.data || []) as Activity[], posts: wall.flatMap((w) => w.data || []) });
      setLoadError(false);
    } catch (e) {
      console.error("Members failed to load", e);
      setLoadError(true);
    }
  }, []);

  const checkPayPal = useCallback(async () => {
    setChecking(true);
    setCheckError(false);
    try {
      savedReport = (await callAdmin({ type: "paypal_billing_report" })) as PayPalReport;
      setReport(savedReport);
    } catch (e) {
      console.error("PayPal check failed", e);
      setCheckError(true);
    } finally { setChecking(false); }
  }, []);

  useEffect(() => {
    load();
    if (!savedReport) checkPayPal();
  }, [load, checkPayPal]);

  const members = useMemo(() => (raw ? buildMembers(raw.profiles, raw.subs, raw.roles, raw.activity, report) : []), [raw, report]);
  const issues = useMemo(() => [...findIssues(members, report), ...findBotIssues(members, raw?.posts || [], cleared)], [members, report, raw, cleared]);

  /** Runs one change, shows the result, and reloads. PayPal is asked again only when billing changed. */
  const run = async (key: string, done: string, work: () => Promise<void>, billingChanged = false) => {
    setBusy(key);
    try {
      await work();
      toast({ title: done });
      await load();
      if (billingChanged) await checkPayPal();
      return true;
    } catch (e: any) {
      toast({ title: "That didn't work", description: e?.message || "Nothing was changed. Try again.", variant: "destructive" });
      await load();
      return false;
    } finally { setBusy(null); }
  };

  const log = async (m: Member, subId: string | undefined, action: string, details: any) => {
    if (!subId) return;
    await supabase.from("subscription_activity").insert({ subscription_id: subId, user_id: m.id, action, details, performed_by: user?.id });
  };

  const paypalRows = (m: Member) => m.subs.filter((s) => s.paypal_subscription_id && s.plan_type !== "ny_sports" && ["active", "suspended"].includes(s.status));

  /** Sets a plan by hand. Any PayPal billing is stopped first so nobody is charged for a plan the site no longer shows. */
  const setPlan = (m: Member, plan: string, days?: number) =>
    run(m.id, plan === "trial" ? `${days}-day trial is on` : `${planLabel(plan)} is on`, async () => {
      const hadPayPal = paypalRows(m).length > 0;
      if (hadPayPal) {
        const r = await supabase.functions.invoke("cancel-subscription", { body: { userId: m.id, planScope: "mets", adminPlanChange: true } });
        if (r.error || (r.data as any)?.error) throw new Error((r.data as any)?.error || "PayPal didn't confirm the change, so the plan is the same as before.");
      }
      const end = new Date();
      if (plan === "trial") end.setDate(end.getDate() + (days || 7));
      else if (plan === "annual") end.setFullYear(end.getFullYear() + 1);
      else if (plan === "premium") end.setMonth(end.getMonth() + 1);
      else end.setDate(end.getDate() + 7);
      const payload = {
        plan_type: plan, status: "active", start_date: new Date().toISOString(), end_date: end.toISOString(),
        amount: plan === "trial" ? 0 : plans[plan as "weekly" | "premium" | "annual"].price,
        payment_method: plan === "trial" ? "trial" : "manual",
      };
      // A row PayPal knows about is never reused: a late PayPal notice could overwrite the new plan.
      const reuse = m.current && !m.current.paypal_subscription_id ? m.current.id : null;
      if (reuse) check(await supabase.from("subscriptions").update(payload).eq("id", reuse));
      else check(await supabase.from("subscriptions").insert({ user_id: m.id, ...payload }));
      await log(m, reuse || m.current?.id, plan === "trial" ? "trial_granted" : "plan_changed", { new_plan: plan, days });
    }, paypalRows(m).length > 0);

  const addDays = (m: Member, days: number) =>
    run(m.id, `Added ${days} days`, async () => {
      if (!m.current) throw new Error("This account has no plan yet. Choose a plan first.");
      const now = new Date();
      const base = m.current.end_date && new Date(m.current.end_date) > now ? new Date(m.current.end_date) : now;
      base.setDate(base.getDate() + days);
      check(await supabase.from("subscriptions").update({ end_date: base.toISOString(), status: "active" }).eq("id", m.current.id));
      await log(m, m.current.id, "extended", { days, new_end_date: base.toISOString() });
    });

  const recordPayment = (m: Member, amount: number, method: string, notes: string) =>
    run(m.id, `Recorded $${amount.toFixed(2)}`, async () => {
      if (!m.current) throw new Error("This account has no plan yet. Choose a plan first.");
      const at = new Date().toISOString();
      check(await supabase.from("subscription_payments").insert({
        subscription_id: m.current.id, user_id: m.id, amount, currency: "USD", payment_method: method,
        payment_date: at, status: "completed", notes: notes || null, recorded_by: user?.id,
      }));
      check(await supabase.from("subscriptions").update({
        last_payment_date: at, last_payment_amount: amount, status: "active",
        total_payments_received: (m.current.total_payments_received || 0) + 1,
      }).eq("id", m.current.id));
      await log(m, m.current.id, "payment_recorded", { amount, method, notes });
    });

  const cancelPlan = (m: Member) =>
    run(m.id, "Plan cancelled", async () => {
      const r = await supabase.functions.invoke("cancel-subscription", { body: { userId: m.id, adminPlanChange: true } });
      if (r.error || (r.data as any)?.error) throw new Error((r.data as any)?.error || "PayPal didn't confirm it, so the plan is still on.");
    }, true);

  const resetPassword = (m: Member) =>
    run(m.id, `Reset link sent to ${m.email}`, async () => {
      check(await supabase.auth.resetPasswordForEmail(m.email, { redirectTo: `${window.location.origin}/auth?mode=reset` }));
    });

  const toggleRole = (m: Member, role: string) => {
    const has = m.roles.includes(role);
    return run(m.id, has ? `${role} removed` : `${role} added`, async () => {
      if (has) return check(await supabase.from("user_roles").delete().eq("user_id", m.id).eq("role", role as any));
      check(await supabase.from("user_roles").insert({ user_id: m.id, role: role as any }));
      if (role === "writer" && !m.active) {
        const end = new Date();
        end.setFullYear(end.getFullYear() + 1);
        check(await supabase.from("subscriptions").insert({
          user_id: m.id, plan_type: "annual", status: "active", amount: 0, payment_method: "writer_comp",
          start_date: new Date().toISOString(), end_date: end.toISOString(), notes: "Complimentary 1-year membership for writer role",
        }));
      }
    });
  };

  const deleteAccount = (m: Member) =>
    run(m.id, "Account deleted", async () => {
      const r = await supabase.functions.invoke("delete-user-account", { body: { user_id: m.id } });
      if (r.error || (r.data as any)?.error) throw new Error((r.data as any)?.error || "The account wasn't deleted.");
    }, paypalRows(m).length > 0);

  /** One-tap fixes from the To fix list. Opening email or PayPal is handled by the button itself. */
  const fix = (key: string, memberId: string | null, a: FixAction) => {
    if (a.type === "stop_row") {
      // Stops only this plan's PayPal billing (confirmed by PayPal) and leaves every other plan alone.
      return run(key, "Plan stopped", async () => { await callAdmin({ type: "update_subscription", subscription_id: a.rowId, updates: { status: "cancelled" } }); }, true);
    }
    if (a.type === "reactivate_row") {
      return run(key, "Plan is back on", async () => {
        check(await supabase.from("subscriptions").update({ status: "active", cancellation_status: null, ...(a.until ? { end_date: a.until } : {}) }).eq("id", a.rowId));
      }, true);
    }
    if (a.type === "restore" && memberId) {
      return run(key, "They can use a paid plan again", async () => {
        check(await supabase.from("subscription_activity").insert({
          subscription_id: a.rowId, user_id: memberId, action: "access_restored", details: { restored_by_admin: true }, performed_by: user?.id,
        }));
      });
    }
    if (a.type === "real_person") {
      const next = [...cleared, key.slice(4)];
      setCleared(next);
      try { localStorage.setItem(CLEARED_KEY, JSON.stringify(next)); } catch { /* stays cleared until the page reloads */ }
      toast({ title: "Marked as a real person" });
      return Promise.resolve(true);
    }
    return Promise.resolve(false);
  };

  return {
    me: user?.id, loading: !raw && !loadError, loadError, reload: load, members, issues, report, checking, checkError, checkPayPal, busy,
    plans, hasPayPal: (m: Member) => paypalRows(m).length > 0,
    setPlan, addDays, recordPayment, cancelPlan, resetPassword, toggleRole, deleteAccount, fix,
  };
}

export type MembersApi = ReturnType<typeof useMembers>;
