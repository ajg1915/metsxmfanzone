import { useEffect, useState } from "react";
import { Heart, Loader2, ThumbsUp, Wrench } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { getFeedbackStatus, sendFeedback, type Rating } from "@/lib/feedbackApi";

// "How is the service?" — shown once to members after 3 days (decided by the member-feedback Worker).
// Hides itself quietly when the member isn't eligible, already answered, or the service can't be reached.
const LATER_KEY = "mxf-feedback-later";
const LATER_DAYS = 3;

function snoozed() {
  try {
    const until = Number(localStorage.getItem(LATER_KEY) || 0);
    return until > Date.now();
  } catch {
    return false;
  }
}

export default function ServiceFeedbackCard({ className = "" }: { className?: string }) {
  const { user, loading } = useAuth();
  const [step, setStep] = useState<"hidden" | "ask" | "improve" | "thanks">("hidden");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (loading || !user) return;
    const preview = new URLSearchParams(window.location.search).get("feedback") === "preview";
    if (!preview && snoozed()) return;
    let alive = true;
    getFeedbackStatus(preview)
      .then((s) => { if (alive && s.show) setStep("ask"); })
      .catch(() => {});
    return () => { alive = false; };
  }, [user, loading]);

  if (step === "hidden") return null;

  const later = () => {
    try { localStorage.setItem(LATER_KEY, String(Date.now() + LATER_DAYS * 86400000)); } catch { /* storage off */ }
    setStep("hidden");
  };

  const submit = async (rating: Rating, text?: string) => {
    setBusy(true);
    setError("");
    try {
      await sendFeedback(rating, text);
      setStep("thanks");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't send. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const choice = "flex min-h-[56px] w-full items-center gap-3 rounded-[14px] border-2 px-4 text-left text-white transition hover:brightness-110 disabled:opacity-60";

  return (
    <section aria-labelledby="fb-title" className={`rounded-[18px] border border-[#2a4a78] bg-[#0f2140] p-4 sm:p-5 text-[#e8eef7] ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-extrabold uppercase tracking-[2px] text-[#ff7a3d]">Quick question</p>
          <h2 id="fb-title" className="mt-1 font-display text-3xl uppercase leading-none text-white">How is the service?</h2>
        </div>
        {step !== "thanks" && (
          <button type="button" onClick={later} className="min-h-[44px] shrink-0 px-2 text-sm text-[#9fb0c8] hover:text-white">Not now</button>
        )}
      </div>

      {step === "ask" && (
        <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
          <button type="button" disabled={busy} onClick={() => submit("love")} className={`${choice} border-[#4f8fe0] bg-[#1d4f91]`}>
            <Heart className="h-6 w-6 shrink-0 text-[#ff7a3d]" aria-hidden="true" /><span className="text-lg font-extrabold">Love it</span>
          </button>
          <button type="button" disabled={busy} onClick={() => submit("like")} className={`${choice} border-[#33598c] bg-[#173c6b]`}>
            <ThumbsUp className="h-6 w-6 shrink-0" aria-hidden="true" /><span className="text-lg font-extrabold">Like it</span>
          </button>
          <button type="button" disabled={busy} onClick={() => setStep("improve")} className={`${choice} border-[#ff5910] bg-[#3a1a0c]`}>
            <Wrench className="h-6 w-6 shrink-0 text-[#ff7a3d]" aria-hidden="true" /><span className="text-lg font-extrabold">Needs improvement</span>
          </button>
        </div>
      )}

      {step === "improve" && (
        <div className="mt-4 flex flex-col gap-2.5">
          <label htmlFor="fb-fix" className="text-[15px] font-bold">Thanks for telling us. What can we do better?</label>
          <textarea
            id="fb-fix"
            rows={4}
            maxLength={2000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Streams, the app, articles, the podcast, anything…"
            className="resize-none rounded-xl border border-[#2a4a78] bg-[#07111d] p-3 text-[15px] text-[#e8eef7] placeholder:text-[#6f84a3] focus:outline-none focus:ring-2 focus:ring-[#ff5910]"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => submit("improve", comment)}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#ff5910] text-[17px] font-extrabold text-white hover:brightness-110 disabled:opacity-60"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}Send to Anthony
          </button>
        </div>
      )}

      {step === "thanks" && (
        <div className="mt-4 rounded-xl bg-[#13305a] p-4 text-center" role="status">
          <p className="font-display text-2xl uppercase text-white">Thank you! LGM</p>
          <p className="mt-1 text-sm text-[#c3d1e6]">Your answer helps us make MetsXMFanZone better.</p>
        </div>
      )}

      {error && <p role="alert" className="mt-3 text-sm text-[#ff9b73]">{error}</p>}
    </section>
  );
}
