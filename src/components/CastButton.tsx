import { useCallback, useEffect, useRef, useState } from "react";
import { Cast } from "lucide-react";
import { toast } from "sonner";
import { isInsecureUrl, toSecureStreamUrl } from "@/lib/streamProxy";

// One "Cast" button for the live player. Our own tap handler opens the device picker directly:
//  - iPhone, iPad and Safari: AirPlay
//  - Chrome and Edge (PC, Android): Google Cast
//  - the installed Android app: its own native Cast plugin (the web view has no Cast support)
// (Google's ready-made launcher icon hides itself until a TV has been found, which left a dead button.)

declare global {
  interface Window {
    __onGCastApiAvailable?: (isAvailable: boolean) => void;
    cast?: any;
    chrome?: any;
  }
}

interface CastButtonProps {
  source: string;
  title?: string;
  getVideo: () => HTMLVideoElement | null;
  className?: string;
}

const CAST_FRAMEWORK_SRC = "https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1";

function nativeCast(): any {
  try {
    const w = window as any;
    return w.Capacitor?.isNativePlatform?.() ? w.Capacitor?.Plugins?.NativeCast ?? null : null;
  } catch { return null; }
}

const frameworkAvailable = () => !!(window.cast?.framework && window.chrome?.cast?.media);

let frameworkReady: Promise<boolean> | null = null;
/** Resolves once Google's Cast code (also loaded from index.html) is usable. */
function loadCastFramework(): Promise<boolean> {
  if (frameworkReady) return frameworkReady;
  frameworkReady = new Promise((resolve) => {
    if (!document.querySelector(`script[src="${CAST_FRAMEWORK_SRC}"]`)) {
      const s = document.createElement("script");
      s.src = CAST_FRAMEWORK_SRC;
      s.async = true;
      document.head.appendChild(s);
    }
    let tries = 0;
    const check = () => {
      if (frameworkAvailable()) return resolve(true);
      if (++tries > 80) return resolve(false);
      window.setTimeout(check, 250);
    };
    check();
  });
  return frameworkReady;
}

type Mode = "none" | "app" | "airplay" | "cast";

export function CastButton({ source, title, getVideo, className = "" }: CastButtonProps) {
  const [mode, setMode] = useState<Mode>("none");
  const [connected, setConnected] = useState(false);
  const loadedRef = useRef("");
  const latest = useRef({ source, title, getVideo });
  latest.current = { source, title, getVideo };

  // Put the stream on the TV once it is connected (and again if the page switches to another stream).
  const loadOnTv = useCallback(async () => {
    const session = window.cast?.framework?.CastContext.getInstance().getCurrentSession();
    const { source: raw, title: name, getVideo: video } = latest.current;
    const url = isInsecureUrl(raw) ? toSecureStreamUrl(raw) : raw;
    if (!session || !url || loadedRef.current === url) return;
    loadedRef.current = url;
    const media = window.chrome.cast.media;
    const info = new media.MediaInfo(url, "application/x-mpegURL");
    info.streamType = media.StreamType.LIVE;
    info.metadata = new media.GenericMediaMetadata();
    info.metadata.title = name || "Live Stream";
    try {
      await session.loadMedia(new media.LoadRequest(info));
      video()?.pause(); // the TV has it now, so don't play it twice
    } catch (e) {
      loadedRef.current = "";
      console.warn("[Cast] the TV could not load the stream:", e);
      toast.error("Your TV connected but couldn't play this stream. Try casting again.");
    }
  }, []);

  useEffect(() => {
    if (nativeCast()) {
      setMode("app");
      const sync = () => nativeCast()?.status?.().then((s: any) => setConnected(!!s?.connected)).catch(() => {});
      sync();
      const t = window.setInterval(sync, 3000);
      return () => window.clearInterval(t);
    }
    const video = latest.current.getVideo() as any;
    if (typeof video?.webkitShowPlaybackTargetPicker === "function") {
      setMode("airplay");
      const sync = () => setConnected(!!video.webkitCurrentPlaybackTargetIsWireless);
      video.addEventListener("webkitcurrentplaybacktargetiswirelesschanged", sync);
      return () => video.removeEventListener("webkitcurrentplaybacktargetiswirelesschanged", sync);
    }

    let cancelled = false;
    let cleanup: (() => void) | undefined;
    loadCastFramework().then((ok) => {
      if (cancelled || !ok) return;
      const fw = window.cast.framework;
      const context = fw.CastContext.getInstance();
      context.setOptions({
        receiverApplicationId: window.chrome.cast.media.DEFAULT_MEDIA_RECEIVER_APP_ID,
        autoJoinPolicy: window.chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED,
        resumeSavedSession: true,
      });
      const onSession = (e: any) => {
        const s = String(e.sessionState);
        if (s === "SESSION_STARTED" || s === "SESSION_RESUMED") {
          setConnected(true);
          void loadOnTv();
        } else if (s === "SESSION_ENDED") {
          loadedRef.current = "";
          setConnected(false);
          latest.current.getVideo()?.play().catch(() => {});
        }
      };
      const type = fw.CastContextEventType.SESSION_STATE_CHANGED;
      context.addEventListener(type, onSession);
      cleanup = () => context.removeEventListener(type, onSession);
      if (context.getCurrentSession()) {
        setConnected(true);
        void loadOnTv();
      }
      setMode("cast");
    });
    return () => { cancelled = true; cleanup?.(); };
  }, [loadOnTv]);

  useEffect(() => {
    if (mode === "cast" && connected) void loadOnTv();
  }, [source, mode, connected, loadOnTv]);

  const onTap = async () => {
    if (mode === "app") {
      const plugin = nativeCast();
      try {
        if (connected) { await plugin.stop(); setConnected(false); }
        else {
          const r = await plugin.cast({ url: isInsecureUrl(source) ? toSecureStreamUrl(source) : source, title: title || "Live Stream" });
          // Newer app versions report back when the TV list closes.
          if (r?.found === 0 && r.nearbyAllowed === false) {
            toast.error("Your phone is hiding your TV. Allow Nearby devices for MetsXMFanZone, then try again.", {
              duration: 15000,
              action: { label: "Open settings", onClick: () => plugin.openSettings?.() },
            });
          } else if (r?.found === 0) {
            toast.error("No TV found. Check that your phone and Chromecast are on the same Wi-Fi and any VPN is off, then try again.", { duration: 12000 });
          }
        }
      } catch {
        toast.error("Casting isn't available on this device.");
      }
      return;
    }
    if (mode === "airplay") {
      (getVideo() as any)?.webkitShowPlaybackTargetPicker();
      return;
    }
    const context = window.cast.framework.CastContext.getInstance();
    if (connected) { context.endCurrentSession(true); return; }
    try {
      await context.requestSession();
    } catch (e: any) {
      const code = typeof e === "string" ? e : e?.code;
      if (code === "cancel") return; // closed the picker
      console.warn("[Cast] could not start:", code);
      toast.error("No TV found. Use the same Wi-Fi as your TV and turn off any VPN, then try again.");
    }
  };

  if (mode === "none") return null;
  const label = connected && mode !== "airplay" ? "Stop casting" : "Cast to TV";
  return (
    <button
      type="button"
      data-guide="stream-cast"
      onClick={onTap}
      aria-label={label}
      title={label}
      className={`flex h-11 items-center gap-2 rounded-full bg-black/60 px-4 text-sm font-bold text-white hover:bg-black/80 ${className}`}
    >
      <Cast className={`h-5 w-5 ${connected ? "text-primary" : ""}`} />
      {connected ? (mode === "airplay" ? "Casting" : "Stop") : "Cast"}
    </button>
  );
}

export default CastButton;
