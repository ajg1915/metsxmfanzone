import { useState } from "react";
import { Download, X } from "lucide-react";
import { APP_FILES, useAppUpdate, versionLabel } from "@/lib/appUpdate";

const TV_CODE = "1297199";

function dismissed(code: number) {
  try {
    return localStorage.getItem("app-update-dismissed") === String(code);
  } catch {
    return false;
  }
}

/**
 * Inside the installed apps only: "Update available" when a newer app file is out.
 * Phone: Update downloads the new app in the phone's browser, then Install.
 * TV: points to Downloader (TVs can't open downloads on their own).
 */
export function AppUpdateBanner() {
  const { kind, latest, updateAvailable } = useAppUpdate();
  const [hidden, setHidden] = useState(false);

  if (!kind || !updateAvailable || !latest || hidden || dismissed(latest.code)) return null;

  const later = () => {
    try { localStorage.setItem("app-update-dismissed", String(latest.code)); } catch { /* ignore */ }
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

  return (
    <div role="status" className="fixed left-1/2 top-2 z-[61] w-[calc(100%-1rem)] max-w-xl -translate-x-1/2 rounded-2xl border border-[#ff5910] bg-[#0b2a5c] p-3 text-white shadow-2xl" style={{ marginTop: "env(safe-area-inset-top)" }}>
      <div className="flex items-center gap-3">
        <img src="/metsxmfanzone-logo.png" alt="" className="h-10 w-10 shrink-0 object-contain" />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-extrabold leading-tight">App update available</p>
          <p className="text-xs text-[#c3d1e6]">Version {versionLabel("phone", latest.code)} is ready to install.</p>
        </div>
        <a
          href={APP_FILES.phone.download}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-[#ff5910] px-4 text-sm font-extrabold text-white"
        >
          <Download className="h-4 w-4" aria-hidden="true" /> Update
        </a>
        <button type="button" onClick={later} aria-label="Later" className="flex h-11 w-9 shrink-0 items-center justify-center text-[#9fb0c8]">
          <X className="h-5 w-5" />
        </button>
      </div>
      <p className="mt-2 text-[11px] leading-snug text-[#9fb0c8]">
        Tap Update, then open the download and tap <b className="text-white">Install</b>. If Android says "App not installed", uninstall the old MetsXMFanZone app once, then tap Update again.
      </p>
    </div>
  );
}
