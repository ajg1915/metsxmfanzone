import { supabase } from "@/integrations/supabase/client";

// Served by the policy-notices Worker (cloudflare/policy-notices-worker.js), data kept in D1.
export const POLICY_API = "https://policy-notices.metsxmfan.workers.dev";

export interface PolicyRow { id: string; name: string; path: string; updated: string; summary: string; seen_at: string }
export interface PolicyRun {
  id: number;
  items: { id: string; name: string; updated: string; summary: string }[];
  created_at: string;
  finished_at: string | null;
  total: number;
  sent: number;
  failed: number;
  last_error: string | null;
}
export interface PolicyStatus { policies: PolicyRow[]; runs: PolicyRun[]; optouts: number }

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Please sign in");
  let res: Response;
  try {
    res = await fetch(`${POLICY_API}${path}`, {
      ...init,
      headers: { ...(init?.headers || {}), Authorization: `Bearer ${token}`, ...(init?.body ? { "Content-Type": "application/json" } : {}) },
    });
  } catch {
    throw new Error("Can't reach the policy email service. It may not be set up in Cloudflare yet.");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error || `Policy email service error (${res.status})`);
  return body as T;
}

export const getPolicyStatus = () => call<PolicyStatus>("/admin/status");
export const getPolicyPreview = () => call<{ subject: string; html: string }>("/admin/preview");
export const sendPolicyTest = () => call<{ ok: boolean; to: string }>("/admin/test", { method: "POST", body: "{}" });
export const runPolicyCheck = () => call<{ changed: string[]; sent: number }>("/admin/check", { method: "POST", body: "{}" });
