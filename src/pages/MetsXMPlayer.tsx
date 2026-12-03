import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Hls from "hls.js";
import { supabase } from "@/integrations/supabase/client";
import { toSecureStreamUrl, toCorsProxyUrl, isInsecureUrl } from "@/lib/streamProxy";
import { playWithSound, unmuteFromTap, rememberSound } from "@/lib/playerSound";

// Proxied through the Supabase hls-proxy so HTTPS pages can play the HTTP origin without mixed-content blocking.
const PROJECT_ID = import.meta.env.VITE_SUPABASE_PROJECT_ID;
/** "We'll be right back" video, looped while the stream is not live. */
const OFFLINE_VIDEO_URL = "https://media.metsxmfanzone.com/offline/offline.mp4?v=20261203";
const DEFAULT_STREAM_URL = `https://${PROJECT_ID}.supabase.co/functions/v1/hls-proxy/hls/metsxmfanzone.m3u8`;


export default function MetsXMPlayer() {
  const [params] = useSearchParams();
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<any>(null);
  const [streamUrl, setStreamUrl] = useState<string | null>(params.get("src") || DEFAULT_STREAM_URL);
  const [title, setTitle] = useState("MetsXMFanZone Live");
  const [description, setDescription] = useState("Watch the Mets game live!");
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const [needsSound, setNeedsSound] = useState(false);
  const [offline, setOffline] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  const startPlayback = (video: HTMLVideoElement) =>
    playWithSound(video, () => setNeedsSound(true), () => {});

  // Remember volume/mute changes made with the built-in controls.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const onVolume = () => {
      if (v.muted && v.dataset.autoMuted === "1") return;
      delete v.dataset.autoMuted;
      if (!v.muted) setNeedsSound(false);
      rememberSound(v);
    };
    v.addEventListener("volumechange", onVolume);
    return () => v.removeEventListener("volumechange", onVolume);
  }, []);

  // Fetch stream from DB if no src param
  useEffect(() => {
    if (streamUrl) return;
    (async () => {
      const { data } = await supabase
        .from("live_streams")
        .select("stream_url, title, description")
        .eq("published", true)
        .eq("status", "live")
        .order("scheduled_start", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (data?.stream_url) {
        setStreamUrl(data.stream_url);
        if (data.title) setTitle(data.title);
        if (data.description) setDescription(data.description);
      } else {
        setStatus("error");
        setErrorMsg("No live stream is currently available.");
        setOffline(true);
      }
    })();
  }, [streamUrl]);

  // Attach HLS
  useEffect(() => {
    if (!streamUrl || !videoRef.current) return;
    const video = videoRef.current;
    let destroyed = false;

    // Try our HTTPS proxy first, then a public CORS proxy, then the raw URL.
    const candidates = Array.from(
      new Set(
        [
          toSecureStreamUrl(streamUrl),
          isInsecureUrl(streamUrl) ? toCorsProxyUrl(streamUrl) : "",
          streamUrl,
        ].filter(Boolean)
      )
    );

    let index = 0;
    let lastTime = -1;
    let everMoved = false;
    let stuckSince = Date.now();
    let mediaRecoveries = 0;
    let networkRetries = 0;

    const fail = (msg: string) => {
      if (destroyed) return;
      index += 1;
      if (index < candidates.length) {
        load();
      } else {
        setStatus("error");
        setErrorMsg(msg);
        setOffline(true);
      }
    };

    const load = () => {
      if (destroyed) return;
      const url = candidates[index];
      setStatus("loading");

      if (hlsRef.current) {
        try { hlsRef.current.destroy(); } catch {}
        hlsRef.current = null;
      }

      // Safari / iOS native HLS
      if (!Hls.isSupported() && video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = url;
        video.addEventListener("loadedmetadata", () => {
          if (!destroyed) setStatus("ready");
        }, { once: true });
        video.addEventListener("error", () => fail("Playback error"), { once: true });
        startPlayback(video);
        return;
      }

      if (!Hls.isSupported()) {
        setStatus("error");
        setErrorMsg("HLS is not supported in this browser.");
        return;
      }

      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        liveDurationInfinity: true,
        backBufferLength: 10,
        manifestLoadingTimeOut: 4000,
        manifestLoadingMaxRetry: 0,
        fragLoadingMaxRetry: 6,
      });
      hlsRef.current = hls;
      hls.loadSource(url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (destroyed) return;
        lastTime = -1;
        stuckSince = Date.now();
        mediaRecoveries = 0;
        networkRetries = 0;
        setStatus("ready");
        startPlayback(video);
      });
      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (!data?.fatal || destroyed) return;

        if (data.type === Hls.ErrorTypes.MEDIA_ERROR && mediaRecoveries < 3) {
          mediaRecoveries += 1;
          try {
            if (mediaRecoveries > 1) hls.swapAudioCodec();
            hls.recoverMediaError();
            return;
          } catch {}
        }

        if (data.type === Hls.ErrorTypes.NETWORK_ERROR && networkRetries < 1) {
          networkRetries += 1;
          try {
            hls.startLoad();
            return;
          } catch {}
        }

        fail(data.details || "Playback error");
      });
    };

    load();

    // A feed marked live that isn't sending video never errors. If playback hasn't moved
    // for 30 seconds, treat it as offline.
    const progressTimer = window.setInterval(() => {
      if (destroyed) return;
      const t = video.currentTime;
      if (video.paused || video.ended || t > lastTime + 0.1) {
        if (!video.paused && t > 0.1) everMoved = true;
        lastTime = t;
        stuckSince = Date.now();
        return;
      }
      // Never started: offline after 5 seconds. Froze mid-stream: after 10 seconds.
      if (Date.now() - stuckSince > (everMoved ? 10000 : 5000)) {
        window.clearInterval(progressTimer);
        setStatus("error");
        setErrorMsg("The stream is not live right now.");
        setOffline(true);
      }
    }, 1000);

    return () => {
      destroyed = true;
      window.clearInterval(progressTimer);
      if (hlsRef.current) {
        try { hlsRef.current.destroy(); } catch {}
        hlsRef.current = null;
      }
      try { video.removeAttribute("src"); video.load(); } catch {}
    };
  }, [streamUrl, retryKey]);

  // Not live: loop the "We'll be right back" video and check for the stream every 5 seconds.
  useEffect(() => {
    if (!offline) return;
    const video = videoRef.current;
    if (!video) return;
    if (hlsRef.current) {
      try { hlsRef.current.destroy(); } catch {}
      hlsRef.current = null;
    }
    video.removeAttribute("crossorigin");
    video.muted = true;
    video.loop = true;
    video.src = OFFLINE_VIDEO_URL;
    video.play().catch(() => {});
    // Keep the video playing and quietly watch the stream's playlist; a live stream rewrites
    // it every few seconds, so once it changes, switch back to the stream.
    let cancelled = false;
    let last = "";
    const check = async () => {
      if (!streamUrl) return;
      for (const url of [toSecureStreamUrl(streamUrl), streamUrl]) {
        try {
          const res = await fetch(url, { cache: "no-store" });
          if (!res.ok) continue;
          const text = await res.text();
          if (!text.includes("#EXT")) return;
          if (!cancelled && last && text !== last) {
            setOffline(false);
            setRetryKey((k) => k + 1);
          }
          last = text;
          return;
        } catch {}
      }
    };
    check();
    const timer = window.setInterval(check, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      video.loop = false;
      try { video.removeAttribute("src"); video.load(); } catch {}
    };
  }, [offline, streamUrl]);

  const play = () => videoRef.current?.play();
  const pause = () => videoRef.current?.pause();
  const fullscreen = () => videoRef.current?.requestFullscreen?.();
  const copyUrl = () => {
    if (streamUrl) navigator.clipboard.writeText(streamUrl);
  };

  return (
    <div style={{ background: "#0a0e27", minHeight: "100vh", padding: 20, fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" }}>
      <div style={{ maxWidth: 1000, margin: "0 auto" }}>
        <div style={{ position: "relative", width: "100%", background: "#000", borderRadius: 12, overflow: "hidden", boxShadow: "0 8px 32px rgba(0,0,0,0.5)" }}>
          <video
            ref={videoRef}
            controls
            playsInline
            style={{ width: "100%", height: "auto", display: "block", background: "#000", aspectRatio: "16 / 9" }}
          >
            Your browser does not support HLS playback.
          </video>
          {needsSound && (
            <button
              type="button"
              onClick={() => { unmuteFromTap(videoRef.current); setNeedsSound(false); }}
              style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)", background: "#ff6b35", color: "#fff", border: "none", borderRadius: 999, padding: "12px 22px", fontSize: 15, fontWeight: 700, cursor: "pointer", boxShadow: "0 8px 24px rgba(0,0,0,0.5)" }}
            >
              🔊 Tap for sound
            </button>
          )}
        </div>

        <div style={{ background: "#1a1f3a", padding: 20, color: "#fff", borderRadius: "0 0 12px 12px", marginTop: -4 }}>
          <div style={{ fontSize: 24, fontWeight: "bold", marginBottom: 8, color: "#ff6b35" }}>
            🔴 {title}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14 }}>
            <span
              style={{
                width: 12,
                height: 12,
                background: status === "ready" ? "#00ff00" : status === "error" ? "#ff3b30" : "#ffaa00",
                borderRadius: "50%",
                display: "inline-block",
                animation: "mxpulse 1s infinite",
              }}
            />
            {status === "ready" ? "LIVE NOW" : status === "error" ? "OFFLINE" : "CONNECTING…"}
          </div>
          <div style={{ marginTop: 12, color: "#b0b0b0", fontSize: 14 }}>
            {status === "error" && errorMsg ? errorMsg : description}
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 15, flexWrap: "wrap" }}>
            <button onClick={play} style={btnStyle}>▶ Play</button>
            <button onClick={pause} style={btnStyle}>⏸ Pause</button>
            <button onClick={fullscreen} style={btnStyle}>⛶ Fullscreen</button>
            <button onClick={copyUrl} style={btnStyle} disabled={!streamUrl}>📋 Copy Stream URL</button>
          </div>
        </div>
      </div>
      <style>{`@keyframes mxpulse { 0%,100% { opacity:1 } 50% { opacity:0.5 } }`}</style>
    </div>
  );
}

const btnStyle: React.CSSProperties = {
  padding: "10px 20px",
  background: "#ff6b35",
  color: "white",
  border: "none",
  borderRadius: 6,
  cursor: "pointer",
  fontSize: 14,
  fontWeight: 600,
};
