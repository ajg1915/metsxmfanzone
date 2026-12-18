import { useEffect, useRef, useState } from "react";
import { Download, Loader2, X } from "lucide-react";
import { APP_FILES, useAppUpdate } from "@/lib/appUpdate";

/**
 * Phone and TV apps: when a newer app file is out, download it by itself as soon as the app opens and
 * hand it to Android, which shows its own "Do you want to update this app?" box (one tap: Update).
 * No uninstalling, no going to the website. Android never lets a sideloaded app replace itself without
 * that one tap, and the very first time it also asks to "Allow from this source".
 */
type Phase = "idle" | "downloading" | "needs-permission" | "ready" | "failed";

function updater(): any {
  const w = window as any;
  return w.Capacitor?.isNativePlatform?.() ? w.Capacitor?.Plugins?.AppUpdater : null;
}

export function AppAutoUpdate() {
  const update = useAppUpdate();
  const [phase, setPhase] = useState<Phase>("idle");
  const [percent, setPercent] = useState(0);
  const [hidden, setHidden] = useState(false);
  const started = useRef(false);

  const run = async () => {
    const plugin = updater();
    if (!plugin) return;
    setPhase("downloading");
    setPercent(0);
    let listener: any;
    try {
      listener = await plugin.addListener?.("progress", (p: { percent: number }) => setPercent(p.percent));
      const r = await plugin.install({ url: APP_FILES[update.kind ?? "phone"].download });
      setPhase(r?.status === "needs-permission" ? "needs-permission" : "ready");
    } catch {
      setPhase("failed");
    } finally {
      try { await listener?.remove?.(); } catch { /* ignore */ }
    }
  };

  useEffect(() => {
    if (!update.kind || !update.updateAvailable || started.current || !updater()) return;
    // Once per new version per app session.
    const key = `mxf-auto-update-${update.latest?.code}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch { /* storage off */ }
    started.current = true;
    void run();
  }, [update.kind, update.updateAvailable, update.latest?.code]);

  // Coming back from Android's "Allow from this source" screen: carry on with the update.
  useEffect(() => {
    if (phase !== "needs-permission") return;
    const onBack = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const r = await updater()?.canInstall();
        if (r?.allowed) void run();
      } catch { /* ignore */ }
    };
    document.addEventListener("visibilitychange", onBack);
    return () => document.removeEventListener("visibilitychange", onBack);
  }, [phase]);

  if (hidden || phase === "idle" || phase === "ready") return null;
  const tv = update.kind === "tv";

  return (
    <div
      role="status"
      className={
        tv
          ? "fixed bottom-8 right-8 z-[60] flex w-[460px] items-center gap-4 rounded-2xl border border-border bg-card/95 p-4 shadow-2xl"
          : "fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+84px)] z-[60] flex items-center gap-3 rounded-2xl border border-border bg-card/95 p-3 shadow-2xl backdrop-blur md:hidden"
      }
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
        {phase === "downloading" ? <Loader2 className="h-5 w-5 animate-spin" /> : <Download className="h-5 w-5" />}
      </div>
      <div className="min-w-0 flex-1">
        {phase === "downloading" && (
          <>
            <p className="text-sm font-bold text-foreground">Updating the app… {percent}%</p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${percent}%` }} />
            </div>
          </>
        )}
        {phase === "needs-permission" && (
          <p className="text-sm text-foreground">
            {tv ? (
              <>
                <b>One-time step:</b> turn on installs for <b>MetsXMFanZone TV</b>, then press Back. The update carries on by itself.
              </>
            ) : (
              <>
                <b>One-time step:</b> turn on <b>Allow from this source</b>, then come back. The update carries on by itself.
              </>
            )}
          </p>
        )}
        {phase === "failed" && <p className="text-sm text-foreground">The update didn't download.</p>}
      </div>
      {phase === "failed" && (
        <button type="button" onClick={() => void run()} className="min-h-[44px] shrink-0 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground">
          Try again
        </button>
      )}
      {phase !== "downloading" && (
        <button type="button" onClick={() => setHidden(true)} className="flex h-11 w-11 shrink-0 items-center justify-center text-muted-foreground" aria-label="Close">
          <X className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}

export default AppAutoUpdate;
