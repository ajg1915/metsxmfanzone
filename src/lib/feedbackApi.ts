import { supabase } from "@/integrations/supabase/client";

// Served by the member-feedback Worker (cloudflare/member-feedback-worker.js), data kept in D1.
export const FEEDBACK_API = "https://member-feedback.metsxmfan.workers.dev";

export type Rating = "love" | "like" | "improve";
export const RATING_LABEL: Record<Rating, string> = { love: "Love it", like: "Like it", improve: "Needs improvement" };
export const SOURCE_LABEL: Record<string, string> = { site: "Site card", day3: "Day 3 email", day7: "Day 7 email", miss: "We miss you email" };
export const PLAN_LABEL: Record<string, string> = { premium: "Monthly", annual: "Yearly", weekly: "Weekly", trial: "Trial" };

export interface FeedbackStatus { show: boolean; answered: boolean; rating: Rating | null }
export interface FeedbackAnswer {
  user_id: string; email: string; name: string; plan: string;
  rating: Rating; comment: string; source: string; updated_at: string;
}
export interface PlannedEmail { email: string; name: string; kind: "day3" | "day7" | "miss"; plan: string; daysAway: number }
export interface FeedbackSummary {
  counts: Record<Rating, number>;
  answers: FeedbackAnswer[];
  emails30: { day3: number; day7: number; miss: number };
  mode: "test" | "live";
  lastPlan: { at: string; live: boolean; list: PlannedEmail[] } | null;
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Please sign in");
  let res: Response;
  try {
    res = await fetch(`${FEEDBACK_API}${path}`, {
      ...init,
      headers: { ...(init?.headers || {}), Authorization: `Bearer ${token}`, ...(init?.body ? { "Content-Type": "application/json" } : {}) },
    });
  } catch {
    throw new Error("Can't reach the feedback service right now. Please try again in a few minutes.");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error || `Feedback service error (${res.status})`);
  return body as T;
}

export const getFeedbackStatus = (preview = false) => call<FeedbackStatus>(`/me${preview ? "?preview=1" : ""}`);
export const sendFeedback = (rating: Rating, comment?: string) =>
  call<{ ok: boolean; emailed: boolean }>("/answer", { method: "POST", body: JSON.stringify({ rating, comment: comment || "" }) });
export const getFeedbackSummary = () => call<FeedbackSummary>("/admin/summary");
export const checkFeedbackEmails = () => call<FeedbackSummary>("/admin/check", { method: "POST", body: "{}" });
export const setFeedbackMode = (live: boolean) => call<{ ok: boolean; mode: string }>("/admin/mode", { method: "POST", body: JSON.stringify({ live }) });
export const sendFeedbackTests = () => call<{ ok: boolean; sent: number }>("/admin/test", { method: "POST", body: "{}" });
