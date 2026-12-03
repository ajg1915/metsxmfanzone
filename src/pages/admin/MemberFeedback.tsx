import { useCallback, useEffect, useState } from "react";
import { Heart, Loader2, Mail, MessageSquareHeart, RefreshCw, Send, ThumbsUp, Wrench } from "lucide-react";
import { AdminPage, AdminPageHeader, AdminEmpty, AdminStat, AdminStatGrid } from "@/components/admin/AdminUI";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import {
  checkFeedbackEmails, getFeedbackSummary, sendFeedbackTests, setFeedbackMode,
  PLAN_LABEL, RATING_LABEL, SOURCE_LABEL, type FeedbackSummary,
} from "@/lib/feedbackApi";

const KIND_LABEL = { day3: "Day 3", day7: "Day 7 reminder", miss: "We miss you" } as const;
const pct = (n: number, total: number) => (total ? `${Math.round((n / total) * 100)}%` : "0%");
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });

export default function MemberFeedback() {
  const { toast } = useToast();
  const [data, setData] = useState<FeedbackSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"" | "mode" | "test" | "check">("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await getFeedbackSummary());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load feedback");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (kind: "mode" | "test" | "check", fn: () => Promise<unknown>, done: string) => {
    setBusy(kind);
    try {
      await fn();
      toast({ title: done });
      if (kind !== "test") await load();
    } catch (e) {
      toast({ title: "That didn't work", description: e instanceof Error ? e.message : "Try again", variant: "destructive" });
    } finally {
      setBusy("");
    }
  };

  const c = data?.counts || { love: 0, like: 0, improve: 0 };
  const total = c.love + c.like + c.improve;
  const live = data?.mode === "live";
  const planned = data?.lastPlan?.list || [];

  return (
    <AdminPage>
      <AdminPageHeader
        icon={MessageSquareHeart}
        title="Member Feedback"
        count={total}
        countLabel="answers"
        description="How is the service? Love it / Like it / Needs improvement"
        actions={<Button size="sm" variant="outline" className="h-9" onClick={load} disabled={loading}><RefreshCw className="mr-1.5 h-3.5 w-3.5" />Refresh</Button>}
      />
      {error && <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}

      {loading && !data ? (
        <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>
      ) : data ? (
        <>
          <AdminStatGrid>
            <AdminStat icon={Heart} label="Love it" value={<>{c.love} <span className="text-xs font-medium text-muted-foreground">{pct(c.love, total)}</span></>} tone="success" />
            <AdminStat icon={ThumbsUp} label="Like it" value={<>{c.like} <span className="text-xs font-medium text-muted-foreground">{pct(c.like, total)}</span></>} />
            <AdminStat icon={Wrench} label="Needs improvement" value={<>{c.improve} <span className="text-xs font-medium text-muted-foreground">{pct(c.improve, total)}</span></>} tone="warning" />
            <AdminStat icon={Mail} label="Emails sent (30 days)" value={<>{data.emails30.day3 + data.emails30.day7 + data.emails30.miss} <span className="text-[10px] font-medium text-muted-foreground">D3 {data.emails30.day3} · D7 {data.emails30.day7} · Miss {data.emails30.miss}</span></>} />
          </AdminStatGrid>

          <Card className={`space-y-3 p-4 ${live ? "border-green-500/40" : "border-yellow-500/40"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-bold">Member emails</p>
                  <Badge variant={live ? "default" : "secondary"}>{live ? "On" : "Test mode"}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {live
                    ? "Day 3, day 7 and \"we miss you\" emails go out every day at 10am ET."
                    : "Nothing goes to members yet. Send yourself the test emails, then turn member emails on."}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" className="h-9" disabled={!!busy} onClick={() => run("test", sendFeedbackTests, "Sent you the 3 test emails")}>
                  {busy === "test" ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Send className="mr-1.5 h-3.5 w-3.5" />}Send me test emails
                </Button>
                <Button size="sm" className="h-9" variant={live ? "secondary" : "default"} disabled={!!busy} onClick={() => run("mode", () => setFeedbackMode(!live), live ? "Member emails paused" : "Member emails are on")}>
                  {busy === "mode" && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}{live ? "Pause member emails" : "Turn on member emails"}
                </Button>
              </div>
            </div>
            <div className="rounded-md border border-border/40 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold">
                  {live ? "Today's list" : "Who would get an email"}
                  {data.lastPlan && <span className="ml-1.5 text-xs font-normal text-muted-foreground">checked {new Date(data.lastPlan.at).toLocaleString()}</span>}
                </p>
                <Button size="sm" variant="ghost" className="h-8" disabled={!!busy} onClick={() => run("check", checkFeedbackEmails, "Checked")}>
                  {busy === "check" ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-1.5 h-3.5 w-3.5" />}Check now
                </Button>
              </div>
              {planned.length === 0 ? (
                <p className="mt-1 text-xs text-muted-foreground">{data.lastPlan ? "Nobody is due an email right now." : "Press Check now to see who's due."}</p>
              ) : (
                <ul className="mt-2 space-y-1 text-sm">
                  {planned.map((p) => (
                    <li key={`${p.email}-${p.kind}`} className="flex min-w-0 flex-wrap items-center gap-x-2">
                      <Badge variant="outline" className="shrink-0">{KIND_LABEL[p.kind]}</Badge>
                      <span className="truncate">{p.name || p.email}</span>
                      <span className="text-xs text-muted-foreground">{PLAN_LABEL[p.plan] || p.plan}{p.kind === "miss" ? ` · away ${p.daysAway} days` : ""}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>

          {data.answers.length === 0 ? (
            <AdminEmpty message="No answers yet. Members see the question after 3 days, and the emails bring more answers once they're on." />
          ) : (
            <div className="grid min-w-0 grid-cols-1 gap-2 md:grid-cols-2">
              {data.answers.map((a) => (
                <Card key={a.user_id} className="min-w-0 space-y-1.5 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-bold">{a.name || a.email}</p>
                      <p className="truncate text-xs text-muted-foreground">{a.email} · {PLAN_LABEL[a.plan] || a.plan || "Member"}</p>
                    </div>
                    <Badge className={`shrink-0 ${a.rating === "improve" ? "bg-orange-600" : a.rating === "love" ? "bg-green-700" : ""}`}>{RATING_LABEL[a.rating]}</Badge>
                  </div>
                  {a.comment && <p className="whitespace-pre-wrap break-words rounded-md bg-muted/40 p-2 text-sm">{a.comment}</p>}
                  <p className="text-xs text-muted-foreground">{fmtDate(a.updated_at)} · {SOURCE_LABEL[a.source] || a.source}</p>
                </Card>
              ))}
            </div>
          )}
          <p className="text-xs text-muted-foreground">Every "Needs improvement" answer with a comment is emailed to you right away. Your 5 AM daily report includes yesterday's answers and any new comments.</p>
        </>
      ) : null}
    </AdminPage>
  );
}
