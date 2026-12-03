import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Loader2, X } from "lucide-react";
import { APP_FILES, useAppUpdate, versionLabel } from "@/lib/appUpdate";

const TV_CODE = "1297199";
const AUTO_KEY = "app-update-auto"; // "<code>:<time>" of the last automatic prompt
const AUTO_EVERY = 12 * 3600000; // if they tap Cancel, ask again after 12 hours

type Updater = {
  install(o: { url: string }): Promise<{ status: "installing" | "needs-permission" | "busy" }>;
  addListener(e: "progress", cb: (p: { percent: number }) => void): Promise<{ remove(): void }> | { remove(): void };
};
type Cap = { isNativePlatform?(): boolean; isPluginAvailable?(n: string): boolean; Plugins?: Record<string, unknown> };

// The app's own updater (app version 2.0.16 and newer). Older apps fall back to the browser download.
function nativeUpdater(): Updater | null {
  const c = (window as unknown as { Capacitor?: Cap }).Capacitor;
  if (!c?.isNativePlatform?.() || !c.isPluginAvailable?.("AppUpdater")) return null;
  return (c.Plugins?.AppUpdater as Updater) || null;
}

const store = {
  get: (k: string) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage off */ } },
};

/**
 * Inside the installed apps only, when a newer app version is out.
 * Phone: the app downloads it and Android shows its "Update this app?" box by itself.
 * TV: points to Downloader (TVs can't install files on their own).
 */
export function AppUpdateBanner() {
  const { kind, latest, updateAvailable } = useAppUpdate();
  const [hidden, setHidden] = useState(false);
  const [phase, setPhase] = useState<"idle" | "downloading" | "installing" | "permission" | "error">("idle");
  const [pct, setPct] = useState(0);
  const [error, setError] = useState("");
  const startedAuto = useRef(false);

  const run = useCallback(async () => {
    const up = nativeUpdater();
    if (!up) {
      window.location.href = APP_FILES.phone.download;
      return;
    }
    setError("");
    setPct(0);
    setPhase("downloading");
    let sub: { remove(): void } | null = null;
    try {
      sub = await up.addListener("progress", (p) => setPct(p.percent || 0));
      const r = await up.install({ url: APP_FILES.phone.download });
      setPhase(r.status === "needs-permission" ? "permission" : r.status === "busy" ? "downloading" : "installing");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setPhase("error");
    } finally {
      sub?.remove();
    }
  }, []);

  // Phone app: start the update by itself (once per version, again 12 hours after a Cancel).
  useEffect(() => {
    if (kind !== "phone" || !updateAvailable || !latest || startedAuto.current || !nativeUpdater()) return;
    const [code, at] = store.get(AUTO_KEY).split(":");
    if (code === String(latest.code) && Date.now() - Number(at || 0) < AUTO_EVERY) return;
    startedAuto.current = true;
    store.set(AUTO_KEY, `${latest.code}:${Date.now()}`);
    void run();
  }, [kind, updateAvailable, latest, run]);

  // After they allow "install unknown apps" in Settings and come back, carry on.
  useEffect(() => {
    if (phase !== "permission") return;
    const back = () => { if (document.visibilityState === "visible") void run(); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [phase, run]);

  if (!kind || !updateAvailable || !latest || hidden) return null;
  if (phase === "idle" && store.get("app-update-dismissed") === String(latest.code)) return null;

  const later = () => {
    store.set("app-update-dismissed", String(latest.code));
    setHidden(true);
  };

  if (kind === "tv") {
    return (
      <div role="status" className="fixed left-1/2 top-4 z-[9999] w-[min(92vw,900px)] -translate-x-1/2 rounded-2xl border border-[#ff4500] bg-[#0b3a8c] px-6 py-4 text-white shadow-2xl">
        <p className="text-lg font-bold">A new MetsXMFanZone TV update is available</p>
        <p className="mt-1 text-base">
          The app updates your shows and pages by itself. To get the newest app version, open <b>Downloader</b> on your TV, type <b className="text-[#ff9a66]">{TV_CODE}</b> and press Go.
        </p>
        <button type="button" autoFocus onClick={later} className="mt-3 rounded-full bg-[#ff4500] px-6 py-2 text-base font-bold text-white focus:outline-none focus:ring-4 focus:ring-white">
          OK
        </button>
      </div>
    );
  }

  const native = !!nativeUpdater();
  const title =
    phase === "downloading" ? `Downloading update… ${pct}%`
    : phase === "installing" ? "Tap Update to finish"
    : phase === "permission" ? "Allow updates, then come back"
    : phase === "error" ? "Update didn't download"
    : "App update available";
  const sub =
    phase === "downloading" ? `Version ${versionLabel("phone", latest.code)}`
    : phase === "installing" ? "Android is asking \"Update this app?\""
    : phase === "permission" ? "Turn on \"Allow from this source\" for MetsXMFanZone."
    : phase === "error" ? "Check your connection and try again."
    : `Version ${versionLabel("phone", latest.code)} is ready to install.`;

  return (
    <div role="status" className="fixed left-1/2 top-2 z-[61] w-[calc(100%-1rem)] max-w-xl -translate-x-1/2 rounded-2xl border border-[#ff5910] bg-[#0b2a5c] p-3 text-white shadow-2xl" style={{ marginTop: "env(safe-area-inset-top)" }}>
      <div className="flex items-center gap-3">
        <img src="/metsxmfanzone-logo.png" alt="" className="h-10 w-10 shrink-0 object-contain" />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-extrabold leading-tight">{title}</p>
          <p className="text-xs text-[#c3d1e6]">{sub}</p>
        </div>
        {phase === "downloading" ? (
          <Loader2 className="h-6 w-6 shrink-0 animate-spin text-[#ff7a3d]" aria-hidden="true" />
        ) : (
          <button type="button" onClick={() => void run()} className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-[#ff5910] px-4 text-sm font-extrabold text-white">
            <Download className="h-4 w-4" aria-hidden="true" /> {phase === "error" || phase === "installing" ? "Try again" : "Update"}
          </button>
        )}
        {phase !== "downloading" && (
          <button type="button" onClick={later} aria-label="Later" className="flex h-11 w-9 shrink-0 items-center justify-center text-[#9fb0c8]">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>
      {phase === "downloading" && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15"><div className="h-full bg-[#ff5910] transition-all" style={{ width: `${pct}%` }} /></div>
      )}
      {!native && phase === "idle" && (
        <p className="mt-2 text-[11px] leading-snug text-[#9fb0c8]">
          Tap Update, then open the download and tap <b className="text-white">Install</b>. If Android says "App not installed", uninstall the old MetsXMFanZone app once, then tap Update again.
        </p>
      )}
      {error && <p className="mt-1 text-[11px] text-[#ff9b73]">{error}</p>}
    </div>
  );
}
