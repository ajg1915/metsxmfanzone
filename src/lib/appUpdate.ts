import { useEffect, useState } from "react";

// Tells the installed Android apps (phone and TV) when a newer app file is out.
// Each app build publishes its versionCode in its GitHub release notes; the app knows its own.
// The website inside the apps updates by itself; this is only for the app file (icon, native features).

export type AppKind = "phone" | "tv";

const REPO = "https://api.github.com/repos/ajg1915/metsxmfanzone/releases/tags/";
export const APP_FILES: Record<AppKind, { tag: string; download: string }> = {
  // Direct GitHub link: inside the app it opens in the phone's browser, which downloads it.
  phone: { tag: "android-app", download: "https://github.com/ajg1915/metsxmfanzone/releases/download/android-app/MetsXMFanZone.apk" },
  tv: { tag: "tv-app", download: "https://github.com/ajg1915/metsxmfanzone/releases/download/tv-app/MetsXMFanZone-TV.apk" },
};

export function installedAppKind(): AppKind | null {
  if (typeof navigator === "undefined") return null;
  const ua = navigator.userAgent;
  if (ua.includes("MetsXMFanZoneTV")) return ua.includes("AmazonStore") ? null : "tv";
  if (ua.includes("MetsXMFanZoneApp")) return "phone";
  return null;
}

export interface LatestApp { code: number; publishedAt: string }

/** Latest published build of an app (cached for an hour so we don't hit GitHub's limit). */
export async function getLatestApp(kind: AppKind): Promise<LatestApp | null> {
  const key = `mxf-latest-${kind}`;
  try {
    const cached = JSON.parse(sessionStorage.getItem(key) || "null");
    if (cached && Date.now() - cached.at < 3600000) return cached.value;
  } catch { /* storage off */ }
  try {
    const res = await fetch(REPO + APP_FILES[kind].tag);
    if (!res.ok) return null;
    const body = await res.json();
    const code = parseInt(/versionCode=(\d+)/.exec(body.body || "")?.[1] ?? "", 10);
    const value = code ? { code, publishedAt: body.published_at || body.created_at || "" } : null;
    try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), value })); } catch { /* storage off */ }
    return value;
  } catch {
    return null;
  }
}

async function installedBuild(): Promise<number> {
  try {
    const { App } = await import("@capacitor/app");
    const info = await App.getInfo();
    return parseInt(info.build, 10) || 0;
  } catch {
    return 0;
  }
}

export const versionLabel = (kind: AppKind, code: number) => (kind === "tv" ? `1.0.${code}` : `2.0.${code - 100}`);

export interface AppUpdateState {
  kind: AppKind | null;
  installed: number;
  latest: LatestApp | null;
  updateAvailable: boolean;
  checked: boolean;
}

/** Inside an installed app: is there a newer version? Outside the apps: kind is null. */
export function useAppUpdate(): AppUpdateState {
  const [state, setState] = useState<AppUpdateState>({ kind: installedAppKind(), installed: 0, latest: null, updateAvailable: false, checked: false });
  useEffect(() => {
    const kind = installedAppKind();
    if (!kind) return;
    let alive = true;
    (async () => {
      const [installed, latest] = await Promise.all([installedBuild(), getLatestApp(kind)]);
      if (!alive) return;
      setState({ kind, installed, latest, updateAvailable: !!installed && !!latest && latest.code > installed, checked: true });
    })();
    return () => { alive = false; };
  }, []);
  return state;
}
