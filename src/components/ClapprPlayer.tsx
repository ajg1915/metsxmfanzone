import { memo, useRef, useEffect, useState, useCallback } from "react";
import Hls from "hls.js";
import { Loader2, AlertCircle, RotateCw, Play, Pause, Volume2, Headphones, Tv, X } from "lucide-react";
import { registerPanelHost, startListening, stopListening, togglePlay as toggleListenPlay, useListenSession } from "@/lib/listenSession";
import { StreamIssueDialog } from "./StreamIssueDialog";
import { StreamControls } from "./player/StreamControls";
import { CastButton } from "./CastButton";
import { Button } from "@/components/ui/button";

import { supabase } from "@/integrations/supabase/client";
import { toSecureStreamUrl, toCorsProxyUrl, isInsecureUrl } from "@/lib/streamProxy";
import { TVStreamOverlay } from "./tv/TVStreamOverlay";
import { STREAMS_REFRESH_EVENT } from "@/lib/forceRefresh";
import { playWithSound, rememberSound, unmuteFromTap } from "@/lib/playerSound";
import { setPlayerState, clearPlayerState, PLAYER_FULLSCREEN_EVENT } from "@/lib/playerBridge";

interface ClapprPlayerProps {
  pageTitle?: string;
  pageDescription?: string;
  source?: string;
  /** Looping standby playlist shown while `source` isn't live. */
  fallbackSource?: string;
  showChrome?: boolean;
  streamId?: string;
}

/** Shown on a loop (muted) whenever a stream is not live. */
export const OFFLINE_VIDEO_URL = "https://media.metsxmfanzone.com/offline/offline.mp4?v=20261203";
const isFileVideo = (u: string) => /\.(mp4|webm)(\?|#|$)/i.test(u);

const isMobile = (() => {
  if (typeof navigator === "undefined") return false;
  return /Android|iPad|iPhone|iPod|Mobile/i.test(navigator.userAgent || "");
})();

const isIos = () => {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /iPad|iPhone|iPod/.test(ua) || (/Mac/.test(ua) && (navigator as any).maxTouchPoints > 1);
};

/** iPhone, iPad and Safari play .m3u8 by themselves, and AirPlay only works that way. */
const prefersNativeHls = (v: HTMLVideoElement) =>
  !!v.canPlayType("application/vnd.apple.mpegurl") && "webkitShowPlaybackTargetPicker" in v;

/**
 * The live player. Everyone gets the browser's own standard video player; the TV app keeps the
 * remote-friendly controls (StreamControls).
 */
export const ClapprPlayer = memo(function ClapprPlayer({
  source,
  fallbackSource,
  pageTitle = "Live Stream",
  streamId,
}: ClapprPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  // Listen-only mode lives in a shared session (lib/listenSession.ts) so the audio keeps playing when the
  // viewer leaves this page, locks the phone or switches apps.
  const listen = useListenSession();
  // Everywhere but the TV app.
  const canListen = typeof window !== "undefined" && !document.documentElement.classList.contains("tv-mode");

  const hlsRef = useRef<Hls | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [needsTap, setNeedsTap] = useState(false);
  const [needsSound, setNeedsSound] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const notifiedRef = useRef(false);
  const [tvFull, setTvFull] = useState(false);
  const [tvMode, setTvMode] = useState(() => typeof document !== "undefined" && document.documentElement.classList.contains("tv-mode"));
  // The Cast button shows and hides along with the standard player's own controls.
  const [barVisible, setBarVisible] = useState(true);
  const barTimer = useRef<number>();
  const pokeBar = useCallback(() => {
    setBarVisible(true);
    window.clearTimeout(barTimer.current);
    barTimer.current = window.setTimeout(() => setBarVisible(false), 3500);
  }, []);
  useEffect(() => () => window.clearTimeout(barTimer.current), []);

  const effectiveSource = source?.trim() || "";
  const standbySource = fallbackSource?.trim() || OFFLINE_VIDEO_URL;
  const [onStandby, setOnStandby] = useState(false);
  // No stream link at all, or the main feed is down: show the standby ("We'll be right back") video.
  const activeSource = (onStandby || !effectiveSource) && standbySource ? standbySource : effectiveSource;

  // A new main feed always starts from the main feed, not the standby.
  useEffect(() => {
    setOnStandby(false);
  }, [effectiveSource]);

  // While the standby loop plays, check the main feed and switch back once it's live.
  useEffect(() => {
    if (!onStandby || !effectiveSource) return;
    let cancelled = false;
    let lastPlaylist = "";
    const check = async () => {
      // Direct first, then via the proxy in case the server blocks cross-site requests.
      for (const url of [effectiveSource, toCorsProxyUrl(effectiveSource)]) {
        try {
          const res = await fetch(url, { cache: "no-store" });
          if (!res.ok) continue;
          const text = await res.text();
          if (!text.includes("#EXT")) return;
          // A live feed rewrites its playlist; an old leftover file doesn't change.
          if (!cancelled && lastPlaylist && text !== lastPlaylist) setOnStandby(false);
          lastPlaylist = text;
          return;
        } catch {}
      }
    };
    check();
    const timer = window.setInterval(check, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [onStandby, effectiveSource]);

  const listening = listen.active && !!effectiveSource && listen.source === effectiveSource;

  const handleTapPlay = useCallback(() => {
    // A tap counts as permission, so start with sound.
    unmuteFromTap(videoRef.current);
    setNeedsTap(false);
    setNeedsSound(false);
  }, []);

  const handleTapSound = useCallback(() => {
    unmuteFromTap(videoRef.current);
    setNeedsSound(false);
  }, []);

  const handleRetry = useCallback(() => {
    setStatus("loading");
    notifiedRef.current = false;
    setOnStandby(false);
    setRetryKey((k) => k + 1);
  }, []);

  // Ask the backend to re-probe the feed so admins get an alert in the portal.
  const notifyAdmins = useCallback(() => {
    if (notifiedRef.current) return;
    notifiedRef.current = true;
    supabase.functions.invoke("monitor-stream-sources").catch(() => {});
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    // Listening instead of watching: the shared audio session has the stream, so this video stays idle.
    if (listening) return;
    if (!activeSource) {
      setStatus("error");
      return;
    }
    // The standby is the "We'll be right back" video when no other standby is set.
    const playingStandby = onStandby || !effectiveSource;

    let destroyed = false;
    let autoplayTimer: number | undefined;
    setStatus("loading");
    setNeedsTap(false);

    // Try the link directly first, then through our HTTPS proxy, which adds the
    // CORS headers browsers need when the stream server doesn't send them.
    const candidates = isFileVideo(activeSource)
      ? [activeSource]
      : Array.from(
          new Set(
            [
              activeSource,
              isInsecureUrl(activeSource) ? toSecureStreamUrl(activeSource) : "",
              toCorsProxyUrl(activeSource),
            ].filter(Boolean)
          )
        );

    // With a standby ready, give up on a dead main feed quickly so viewers aren't
    // left on a blank player while it retries.
    const quickFail = !playingStandby && !!standbySource && !!effectiveSource;

    let index = 0;
    let mediaRecoveries = 0;
    let networkRetries = 0;
    let retryTimer: number | undefined;
    let watchdogTimer: number | undefined;
    // Set once real video data arrives, so a paused-by-autoplay player isn't treated as dead.
    let gotMedia = false;
    // Set once the stream answers: from then on it is only slow, not down.
    let gotPlaylist = false;

    const onPlaying = () => {
      if (destroyed) return;
      gotMedia = true;
      mediaRecoveries = 0;
      networkRetries = 0;
      setStatus("ready");
      setNeedsTap(false);
    };

    const tryAutoplay = () => {
      playWithSound(
        video,
        () => { if (!destroyed) setNeedsSound(true); },
        () => { if (!destroyed) setNeedsTap(true); },
      );
      autoplayTimer = window.setTimeout(() => {
        if (!destroyed && video.paused) setNeedsTap(true);
      }, 1500);
    };

    const fail = () => {
      if (destroyed) return;
      index += 1;
      if (index < candidates.length) {
        load();
      } else {
        notifyAdmins();
        // Main feed is down: play the standby loop instead of an error screen.
        if (!playingStandby && standbySource) {
          setStatus("loading");
          setOnStandby(true);
          return;
        }
        setStatus("error");
        // Live feeds come and go — keep trying quietly from the top.
        index = 0;
        retryTimer = window.setTimeout(() => {
          if (destroyed) return;
          setStatus("loading");
          load();
        }, 15000);
      }
    };

    const load = () => {
      if (destroyed) return;
      const url = candidates[index];

      if (hlsRef.current) {
        try { hlsRef.current.destroy(); } catch {}
        hlsRef.current = null;
      }

      // A plain video file (the "We'll be right back" loop): play it directly, muted, on repeat.
      if (isFileVideo(url)) {
        video.removeAttribute("crossorigin");
        video.muted = true;
        video.loop = true;
        video.src = url;
        video.addEventListener("error", fail, { once: true });
        video.play().catch(() => { if (!destroyed) setNeedsTap(true); });
        return;
      }
      video.loop = false;
      const native = prefersNativeHls(video);
      if (native) video.removeAttribute("crossorigin");
      else if (!isIos()) video.crossOrigin = "anonymous";

      // Safari / iOS (and anything hls.js can't run on): play the link directly.
      if ((native || !Hls.isSupported()) && video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = url;
        video.addEventListener("loadedmetadata", () => {
          gotMedia = true;
          if (!destroyed) setStatus("ready");
        }, { once: true });
        video.addEventListener("error", fail, { once: true });
        tryAutoplay();
        return;
      }

      if (!Hls.isSupported()) {
        setStatus("error");
        return;
      }

      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: isMobile ? 15 : 8,
        maxBufferLength: isMobile ? 18 : 10,
        maxMaxBufferLength: isMobile ? 30 : 20,
        maxBufferSize: 60 * 1000 * 1000,
        maxBufferHole: 0.5,
        liveSyncDurationCount: 3,
        liveMaxLatencyDurationCount: isMobile ? 8 : 6,
        liveDurationInfinity: true,
        highBufferWatchdogPeriod: 2,
        nudgeMaxRetry: 20,
        manifestLoadingTimeOut: quickFail ? 4000 : 20000,
        manifestLoadingMaxRetry: quickFail ? 0 : 6,
        levelLoadingTimeOut: quickFail ? 4000 : 20000,
        levelLoadingMaxRetry: quickFail ? 0 : 6,
        fragLoadingTimeOut: 30000,
        fragLoadingMaxRetry: 10,
        startFragPrefetch: true,
      });
      hlsRef.current = hls;

      hls.loadSource(url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (destroyed) return;
        gotPlaylist = true;
        setStatus("ready");
        tryAutoplay();
      });
      hls.on(Hls.Events.FRAG_BUFFERED, () => { gotMedia = true; });
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (destroyed) return;

        // Non-fatal buffer stalls are common on mobile networks — nudge past them.
        if (!data?.fatal) {
          if (data?.details === Hls.ErrorDetails.BUFFER_STALLED_ERROR) {
            try {
              const live = hls.liveSyncPosition;
              if (typeof live === "number" && live > 0) video.currentTime = live;
              video.play().catch(() => {});
            } catch {}
          }
          return;
        }

        if (data.type === Hls.ErrorTypes.MEDIA_ERROR && mediaRecoveries < 3) {
          mediaRecoveries += 1;
          try {
            if (mediaRecoveries > 1) hls.swapAudioCodec();
            hls.recoverMediaError();
            return;
          } catch {}
        }

        if (data.type === Hls.ErrorTypes.NETWORK_ERROR && networkRetries < (quickFail ? 0 : 3)) {
          networkRetries += 1;
          try {
            hls.startLoad();
            return;
          } catch {}
        }

        console.error("[Player] fatal HLS error:", data.type, data.details);
        fail();
      });
    };


    // Standby is a finished playlist, so restart it whenever it reaches the end.
    const onEnded = () => {
      if (destroyed || !playingStandby) return;
      try { video.currentTime = 0; } catch {}
      video.play().catch(() => {});
    };

    video.addEventListener("playing", onPlaying);
    video.addEventListener("ended", onEnded);
    load();

    // If the main feed never actually starts (e.g. an old playlist left on the
    // server), move to the standby instead of sitting on a blank player.
    if (quickFail) {
      watchdogTimer = window.setTimeout(() => {
        if (destroyed || gotMedia || gotPlaylist) return;
        notifyAdmins();
        setStatus("loading");
        setOnStandby(true);
      }, 5000);
    }

    // A feed marked "live" that isn't really sending video (empty or leftover playlist) never
    // errors, it just sits there. If playback hasn't moved for 30 seconds, show the standby.
    let progressTimer: number | undefined;
    if (!playingStandby && standbySource && effectiveSource) {
      let lastTime = -1;
      let everMoved = false;
      let stuckSince = Date.now();
      progressTimer = window.setInterval(() => {
        if (destroyed) return;
        const t = video.currentTime;
        // Paused (autoplay blocked or the viewer paused) or moving normally: not stuck.
        if (video.paused || video.ended || t > lastTime + 0.1) {
          if (!video.paused && t > 0.1) everMoved = true;
          lastTime = t;
          stuckSince = Date.now();
          return;
        }
        // Never answered: offline after 5 seconds. Answered but slow to start (weak signal), or
        // froze mid-stream: give it 15 seconds before switching away from a working stream.
        if (Date.now() - stuckSince > (everMoved || gotPlaylist || gotMedia ? 15000 : 5000)) {
          window.clearInterval(progressTimer);
          notifyAdmins();
          setStatus("loading");
          setOnStandby(true);
        }
      }, 1000);
    }

    return () => {
      destroyed = true;
      if (progressTimer) window.clearInterval(progressTimer);
      if (autoplayTimer) window.clearTimeout(autoplayTimer);
      if (retryTimer) window.clearTimeout(retryTimer);
      if (watchdogTimer) window.clearTimeout(watchdogTimer);
      video.removeEventListener("playing", onPlaying);
      video.removeEventListener("ended", onEnded);
      if (hlsRef.current) {
        try { hlsRef.current.destroy(); } catch {}
        hlsRef.current = null;
      }
      try { video.removeAttribute("src"); video.load(); } catch {}
    };
  }, [activeSource, onStandby, effectiveSource, standbySource, retryKey, notifyAdmins, listening]);

  // Tell the Watch / Listen, Cast to TV and Full screen buttons under the player what is playing.
  const liveReady = (status === "ready" || listening) && !!effectiveSource && !onStandby;
  useEffect(() => {
    setPlayerState({ source: liveReady && canListen ? effectiveSource : "", title: pageTitle, ready: liveReady, streamId });
  }, [liveReady, canListen, effectiveSource, pageTitle, streamId]);
  useEffect(() => () => clearPlayerState(), []);

  // While the big Listening panel is on screen, the floating mini player stays hidden.
  useEffect(() => {
    if (!listening) return;
    return registerPanelHost();
  }, [listening]);

  // TV mode: go straight to full screen when the stream page opens, whether or not the stream
  // has started yet (slow or standby streams never show the controls that used to trigger this).
  // Once per page visit; Back leaves full screen and it stays out.
  useEffect(() => {
    const html = document.documentElement;
    let done = false;
    const enter = () => {
      const el = containerRef.current;
      if (done || !el || window.location.pathname === "/tv") return;
      if (!html.classList.contains("tv-mode")) return;
      done = true;
      observer.disconnect();
      el.classList.add("ios-pseudo-fullscreen");
    };
    // TV mode can switch on after the page opens (once sign-in and membership have loaded),
    // so watch for it as long as this player is on screen instead of checking once.
    const observer = new MutationObserver(enter);
    const modeObserver = new MutationObserver(() => setTvMode(html.classList.contains("tv-mode")));
    modeObserver.observe(html, { attributes: true, attributeFilter: ["class"] });
    observer.observe(html, { attributes: true, attributeFilter: ["class"] });
    enter();
    // Show the TV overlay while this player is in TV full screen.
    const sync = () => {
      const el = containerRef.current;
      setTvMode(html.classList.contains("tv-mode"));
      setTvFull(!!el && el.classList.contains("ios-pseudo-fullscreen") && html.classList.contains("tv-mode"));
    };
    const fsObserver = new MutationObserver(sync);
    if (containerRef.current) fsObserver.observe(containerRef.current, { attributes: true, attributeFilter: ["class"] });
    sync();
    return () => {
      observer.disconnect();
      fsObserver.disconnect();
      modeObserver.disconnect();
    };
  }, []);

  // The "Full screen" button under the player (the TV controls handle it themselves).
  useEffect(() => {
    if (tvMode) return;
    const onRequest = () => {
      const v = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
      if (!v) return;
      if (v.requestFullscreen) v.requestFullscreen().catch(() => v.webkitEnterFullscreen?.());
      else v.webkitEnterFullscreen?.();
    };
    window.addEventListener(PLAYER_FULLSCREEN_EVENT, onRequest);
    return () => window.removeEventListener(PLAYER_FULLSCREEN_EVENT, onRequest);
  }, [tvMode]);

  // Remember the viewer's own volume and mute choices from the standard controls.
  useEffect(() => {
    const v = videoRef.current;
    if (!v || tvMode) return;
    const onVolume = () => {
      if (v.loop) return; // the offline video is muted on purpose
      if (v.dataset.autoMuted) {
        if (v.muted) return;
        delete v.dataset.autoMuted;
      }
      setNeedsSound(false);
      rememberSound(v);
    };
    v.addEventListener("volumechange", onVolume);
    return () => v.removeEventListener("volumechange", onVolume);
  }, [tvMode]);

  // Admin › Clear cache › Refresh live streams: restart this player with the latest stream.
  useEffect(() => {
    const onRefresh = () => handleRetry();
    window.addEventListener(STREAMS_REFRESH_EVENT, onRefresh);
    return () => window.removeEventListener(STREAMS_REFRESH_EVENT, onRefresh);
  }, [handleRetry]);

  // Phones and small tablets turned sideways: the player takes over the whole screen, and goes
  // back into the page when turned upright. (TV mode handles full screen on its own.)
  useEffect(() => {
    const mq = window.matchMedia("(orientation: landscape) and (max-height: 500px)");
    let applied = false;
    const apply = () => {
      const el = containerRef.current;
      if (!el || document.documentElement.classList.contains("tv-mode")) return;
      if (mq.matches) {
        el.classList.add("ios-pseudo-fullscreen");
        applied = true;
      } else if (applied) {
        el.classList.remove("ios-pseudo-fullscreen");
        applied = false;
      }
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  return (
    <div ref={containerRef} className="stream-player relative h-full w-full aspect-video overflow-hidden bg-player group" onPointerMove={pokeBar} onPointerDown={pokeBar}>
      <video
        ref={videoRef}
        className="absolute inset-0 h-full w-full object-contain bg-player"
        playsInline
        controls={!tvMode && !listening && !needsTap && status === "ready"}
        controlsList="nodownload noplaybackrate"
        onPause={() => setBarVisible(true)}
        onPlay={pokeBar}
        onClick={!tvMode ? undefined : () => {
          const v = videoRef.current;
          if (!v) return;
          if (v.paused) v.play().catch(() => {});
          else v.pause();
        }}
        {...{ "webkit-playsinline": "true" }}
        x-webkit-airplay="allow"
        crossOrigin={isIos() ? undefined : "anonymous"}
      />


      {/* Top left, so it never covers the logo in the video. */}
      {!tvMode && !listening && liveReady && (
        <CastButton
          source={effectiveSource}
          title={pageTitle}
          getVideo={() => videoRef.current}
          className={`absolute left-3 top-3 z-40 transition-opacity duration-200 ${barVisible || needsTap ? "" : "pointer-events-none opacity-0"}`}
        />
      )}

      {tvFull && <TVStreamOverlay title={pageTitle} streamId={streamId} />}

      {listening && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-1.5 overflow-hidden bg-gradient-to-b from-[hsl(var(--mets-blue))] to-[hsl(var(--mets-blue-dark))] px-3 py-2 text-center text-white sm:gap-3">
          <button
            type="button"
            onClick={() => stopListening()}
            className="absolute right-2 top-2 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/40 text-white active:scale-95"
            aria-label="Close listen mode and watch the video"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-primary bg-primary/10 sm:h-24 sm:w-24">
            <Headphones className="h-7 w-7 text-primary sm:h-10 sm:w-10" />
          </div>
          <div className={`mxf-eq flex h-5 items-end gap-[3px] sm:h-7 ${listen.playing ? "" : "mxf-eq-paused"}`} aria-hidden="true">
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <span key={i} className="w-[4px] rounded-full bg-primary" style={{ animationDelay: `${i * 0.12}s` }} />
            ))}
          </div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-primary sm:text-xs">
            {listen.status === "loading" ? "Connecting…" : listen.playing ? "Listening live" : "Paused"}
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => toggleListenPlay()}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xl shadow-black/40 active:scale-95 sm:h-14 sm:w-14"
              aria-label={listen.playing ? "Pause" : "Play"}
            >
              {listen.status === "loading" ? <Loader2 className="h-5 w-5 animate-spin" /> : listen.playing ? <Pause className="h-5 w-5" fill="currentColor" /> : <Play className="ml-0.5 h-5 w-5" fill="currentColor" />}
            </button>
            <button
              type="button"
              onClick={() => stopListening()}
              className="flex min-h-[44px] items-center gap-1.5 rounded-full border border-white/30 bg-white/10 px-4 text-xs font-bold active:scale-95"
            >
              <Tv className="h-4 w-4" /> Back to the video
            </button>
          </div>
        </div>
      )}

      {tvMode && status === "ready" && !listening && (
        <StreamControls
          videoRef={videoRef}
          hlsRef={hlsRef}
          containerRef={containerRef}
          onReload={handleRetry}
          channelLabel={pageTitle}
          source={activeSource}
          streamId={streamId}
          onListen={canListen && !!effectiveSource && !onStandby ? () => startListening({ source: effectiveSource, title: pageTitle }) : undefined}
        />
      )}


      {status === "loading" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-player/60 text-player-foreground gap-2 pointer-events-none">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-xs text-player-foreground/80">Loading stream…</p>
        </div>
      )}

      {status === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-player/80 text-player-foreground gap-3 p-4 text-center">
          <AlertCircle className="w-10 h-10 text-destructive" />
          <p className="text-sm font-medium">Stream unavailable</p>
          <p className="text-xs text-player-foreground/70">Stream goes live 30 minutes before game time</p>
          <Button
            onClick={handleRetry}
            size="sm"
            className="mt-1 text-xs"
          >
            <RotateCw className="w-3.5 h-3.5" /> Retry
          </Button>
          <StreamIssueDialog streamId={streamId} streamTitle={pageTitle} video={videoRef.current} />
        </div>
      )}

      {status === "ready" && needsSound && !needsTap && (
        <button
          type="button"
          onClick={handleTapSound}
          className="absolute left-1/2 top-1/2 z-30 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-2xl shadow-primary/40 animate-pulse"
        >
          <Volume2 className="h-5 w-5" /> Tap for sound
        </button>
      )}

      {status === "ready" && needsTap && (
        <Button
          onClick={handleTapPlay}
          variant="ghost"
          className="absolute inset-0 z-30 flex h-full w-full flex-col items-center justify-center gap-3 rounded-none bg-player/70 text-player-foreground backdrop-blur-sm hover:bg-player/80"
        >
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-primary flex items-center justify-center shadow-2xl shadow-primary/40 animate-pulse">
            <Play className="w-8 h-8 sm:w-10 sm:h-10 text-primary-foreground ml-1" fill="currentColor" />
          </div>
          <p className="text-sm sm:text-base font-bold">Tap to play</p>
          <p className="text-[11px] sm:text-xs text-player-foreground/70 max-w-[280px] text-center px-4">
            Your browser blocked autoplay. Tap anywhere on the player to start the stream.
          </p>
        </Button>
      )}
    </div>
  );
});

export default ClapprPlayer;
