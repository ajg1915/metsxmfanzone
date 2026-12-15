import { useCallback, useEffect, useState } from "react";
import { FileText, Loader2, RefreshCw, Send } from "lucide-react";
import { AdminPage, AdminPageHeader, AdminEmpty } from "@/components/admin/AdminUI";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { getPolicyPreview, getPolicyStatus, runPolicyCheck, sendPolicyTest, type PolicyStatus } from "@/lib/policyNoticesApi";

const niceDate = (ymd: string) =>
  new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export default function PolicyUpdates() {
  const { toast } = useToast();
  const [data, setData] = useState<PolicyStatus | null>(null);
  const [preview, setPreview] = useState<{ subject: string; html: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"" | "test" | "check">("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [s, p] = await Promise.all([getPolicyStatus(), getPolicyPreview()]);
      setData(s);
      setPreview(p);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const test = async () => {
    setBusy("test");
    try {
      const r = await sendPolicyTest();
      toast({ title: "Test sent", description: `Check ${r.to}` });
    } catch (e) {
      toast({ title: "Could not send the test", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setBusy("");
    }
  };
  const check = async () => {
    setBusy("check");
    try {
      const r = await runPolicyCheck();
      toast({ title: r.changed.length ? "Change found, emails going out" : "No policy changes", description: r.sent ? `${r.sent} emails sent` : undefined });
      await load();
    } catch (e) {
      toast({ title: "Check failed", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setBusy("");
    }
  };

  return (
    <AdminPage>
      <AdminPageHeader
        icon={FileText}
        title="Policy Updates"
        description="When the Terms of Service or Privacy Policy date changes, every member with an account gets an email automatically (checked every hour). People who unsubscribed are skipped."
        actions={
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className="mr-2 h-4 w-4" /> Refresh
          </Button>
        }
      />

      {loading && !data ? (
        <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : error ? (
        <AdminEmpty message={error} />
      ) : data ? (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {data.policies.map((p) => (
              <Card key={p.id} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">{p.name}</p>
                    <p className="text-xs text-muted-foreground">Last updated {niceDate(p.updated)}</p>
                  </div>
                  <a href={p.path} target="_blank" rel="noreferrer" className="text-xs font-semibold text-primary">View page</a>
                </div>
                {p.summary && <p className="mt-3 text-sm text-muted-foreground">{p.summary}</p>}
              </Card>
            ))}
          </div>

          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">Emails sent</p>
                <p className="text-xs text-muted-foreground">{data.optouts} {data.optouts === 1 ? "person has" : "people have"} unsubscribed from these emails.</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={check} disabled={!!busy}>
                  {busy === "check" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />} Check now
                </Button>
                <Button size="sm" onClick={test} disabled={!!busy}>
                  {busy === "test" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />} Send a test to me
                </Button>
              </div>
            </div>
            {data.runs.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">No policy emails have gone out yet. The next one goes out the first hour after a policy's date changes.</p>
            ) : (
              <div className="mt-4 divide-y divide-border/60">
                {data.runs.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                    <div>
                      <p className="font-medium">{r.items.map((i) => i.name).join(" and ")}</p>
                      <p className="text-xs text-muted-foreground">Started {when(r.created_at)}{r.last_error ? ` · last error: ${r.last_error}` : ""}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">{r.sent} of {r.total} sent{r.failed ? `, ${r.failed} failed` : ""}</span>
                      <Badge variant={r.finished_at ? "secondary" : "default"}>{r.finished_at ? "Done" : "Sending"}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {preview && (
            <Card className="overflow-hidden p-0">
              <div className="border-b border-border/60 px-5 py-3">
                <p className="text-sm font-semibold">Email preview</p>
                <p className="text-xs text-muted-foreground">Subject: {preview.subject}</p>
              </div>
              <iframe title="Policy email preview" srcDoc={preview.html} className="h-[640px] w-full bg-[#07111d]" sandbox="" />
            </Card>
          )}
        </div>
      ) : null}
    </AdminPage>
  );
}
