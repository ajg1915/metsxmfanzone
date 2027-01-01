import { useState } from "react";
import { Flag, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const REASONS = ["Bot or AI account", "Spam or advertising", "Harassment or hate", "Fake photo, quote or news", "Something else"];

/** Flag on a post or comment. The report is emailed to support; the person reported isn't told. */
export default function ReportButton({ kind, id, authorId, authorName, content, small = false }: {
  kind: "post" | "comment"; id: string; authorId: string; authorName: string; content: string; small?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setBusy(true);
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch("/api/help-message", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token || ""}` },
        body: JSON.stringify({ kind: "report", target: kind, id, authorId, authorName, content: content.slice(0, 1000), reason, note: note.trim() }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.success) throw new Error(body.error);
      toast.success("Report sent. We'll take a look.");
      setOpen(false); setReason(""); setNote("");
    } catch (e) {
      toast.error((e instanceof Error && e.message) || "The report didn't send. Please email support@metsxmfanzone.com.");
    } finally { setBusy(false); }
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Report this ${kind}`} title={`Report this ${kind}`}
        className={`flex items-center justify-center text-muted-foreground hover:text-destructive ${small ? "-my-2 h-9 w-9" : "h-11 w-11"}`}>
        <Flag className={small ? "h-3.5 w-3.5" : "h-4 w-4"} />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Report this {kind}</DialogTitle>
            <DialogDescription>Only our team sees this. They won't know it was you.</DialogDescription>
          </DialogHeader>
          <div role="radiogroup" aria-label="Reason" className="grid gap-2">
            {REASONS.map((r) => (
              <button key={r} type="button" role="radio" aria-checked={reason === r} onClick={() => setReason(r)}
                className={`min-h-[48px] rounded-xl border px-4 text-left text-base font-semibold ${reason === r ? "bg-primary text-primary-foreground" : "bg-card text-foreground"}`}>{r}</button>
            ))}
          </div>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} aria-label="Anything else we should know" placeholder="Anything else we should know? (optional)" className="text-base" />
          <Button onClick={send} disabled={!reason || busy} className="h-12 text-base font-bold">{busy ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Sending" /> : "Send report"}</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
