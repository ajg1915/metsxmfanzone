import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, Download, LockKeyhole, Smartphone, Tv } from "lucide-react";
import { usePlanAccess } from "@/hooks/usePlanAccess";
import { APP_FILES, getLatestApp, useAppUpdate, versionLabel, type AppKind, type LatestApp } from "@/lib/appUpdate";

// Latest app version, and (inside the installed app) whether this phone is up to date.
function AppVersion({ kind }: { kind: AppKind }) {
  const here = useAppUpdate();
  const [latest, setLatest] = useState<LatestApp | null>(null);
  useEffect(() => { let alive = true; getLatestApp(kind).then((l) => { if (alive) setLatest(l); }); return () => { alive = false; }; }, [kind]);
  const inThisApp = here.kind === kind && here.checked;
  if (inThisApp && here.updateAvailable && here.latest) {
    return kind === "phone" ? (
      <a href={APP_FILES.phone.download} className="flex items-center justify-between gap-3 rounded-lg border border-[#ff5910] bg-[#ff5910]/10 px-4 py-3 text-sm">
        <span><b className="text-foreground">Update available</b><br /><span className="text-muted-foreground">You have {versionLabel(kind, here.installed)} · new {versionLabel(kind, here.latest.code)}</span></span>
        <span className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#ff5910] px-4 font-bold text-white"><Download className="h-4 w-4" /> Update</span>
      </a>
    ) : (
      <p className="rounded-lg border border-[#ff5910] bg-[#ff5910]/10 px-4 py-3 text-sm"><b>Update available</b> ({versionLabel(kind, here.latest.code)}): open Downloader and enter {TV_CODE}.</p>
    );
  }
  if (inThisApp && here.installed) {
    return <p className="flex items-center gap-1.5 text-xs text-emerald-300"><Check className="h-3.5 w-3.5" /> You have the latest version ({versionLabel(kind, here.installed)})</p>;
  }
  if (!latest) return null;
  const when = latest.publishedAt ? new Date(latest.publishedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
  return <p className="text-xs text-muted-foreground">Latest version {versionLabel(kind, latest.code)}{when ? ` · updated ${when}` : ""}</p>;
}

// Account: the Android app and the TV app, for paid members only.
const TV_CODE = "1297199";
const ANDROID_URL = "https://metsxmfanzone.com/android-app";
const TV_URL = "https://metsxmfanzone.com/tv-app";

export default function MemberApps() {
  const { can, loading } = usePlanAccess();
  const canAndroid = can("apps");
  const canTV = can("tvApp");
  const isPremium = canAndroid || canTV;
  const [copied, setCopied] = useState(false);

  if (loading) return null;

  const copy = () => {
    void navigator.clipboard?.writeText(TV_CODE);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section className="p-0" aria-labelledby="member-apps">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="member-apps" className="text-xl text-foreground">Get the apps</h2>
        {isPremium && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
            <Check className="h-3.5 w-3.5" /> Paid member
          </span>
        )}
      </div>

      {!isPremium ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-border/50 bg-card/70 p-5">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/15">
            <LockKeyhole className="h-5 w-5 text-primary" />
          </div>
          <h3 className="text-lg font-bold text-foreground">Apps are for paid members</h3>
          <p className="max-w-xl text-sm text-muted-foreground">
            Pick a plan to unlock the Android app. Monthly and Yearly also include the TV app for Fire TV, Android TV and Google TV.
          </p>
          <Link to="/pricing" className="inline-flex h-11 items-center rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground hover:opacity-90">
            See plans
          </Link>
        </div>
      ) : (
        <div className={`grid grid-cols-1 gap-4 ${canAndroid && canTV ? "md:grid-cols-2" : ""}`}>
          {/* TV app */}
          {canTV && (
          <div className="flex flex-col gap-4 rounded-xl border border-border/50 bg-card/70 p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-secondary/40"><Tv className="h-6 w-6 text-primary" /></div>
              <div>
                <h3 className="text-lg font-bold text-foreground">MetsXMFanZone TV</h3>
                <p className="text-xs text-muted-foreground">Fire TV · Android TV · Google TV</p>
              </div>
            </div>
            <AppVersion kind="tv" />
            <div className="flex items-center justify-between gap-3 rounded-lg bg-secondary/30 px-4 py-3">
              <div>
                <p className="text-xs text-muted-foreground">Downloader code</p>
                <p className="font-display text-4xl tracking-[0.08em] text-foreground">{TV_CODE}</p>
              </div>
              <button type="button" onClick={copy} className="inline-flex h-11 items-center gap-2 rounded-full border border-border/60 px-4 text-sm font-semibold text-foreground hover:border-primary/60">
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
              <li>On your TV, install the free <b className="text-foreground">Downloader</b> app.</li>
              <li>Open it, type <b className="text-foreground">{TV_CODE}</b> and press Go.</li>
              <li>Install, open MetsXMFanZone TV and sign in.</li>
            </ol>
            <a href={TV_URL} className="mt-auto inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary text-sm font-bold text-primary-foreground hover:opacity-90">
              <Download className="h-4 w-4" /> Download TV app (.apk)
            </a>
          </div>
          )}

          {/* Android phone and tablet app */}
          {canAndroid && (
          <div className="flex flex-col gap-4 rounded-xl border border-border/50 bg-card/70 p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-secondary/40"><Smartphone className="h-6 w-6 text-primary" /></div>
              <div>
                <h3 className="text-lg font-bold text-foreground">MetsXMFanZone for Android</h3>
                <p className="text-xs text-muted-foreground">Phones and tablets</p>
              </div>
            </div>
            <AppVersion kind="phone" />
            <div className="hidden items-center gap-4 rounded-lg bg-secondary/30 p-4 md:flex">
              <div className="shrink-0 rounded-md bg-white p-2"><QRCodeSVG value={ANDROID_URL} size={88} /></div>
              <p className="text-sm text-muted-foreground">On a computer? Scan this with your phone's camera to download it straight to your phone.</p>
            </div>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
              <li>Tap Download on your Android phone or tablet.</li>
              <li>If asked, allow installs from your browser.</li>
              <li>Open the app and sign in.</li>
            </ol>
            <a href={ANDROID_URL} className="mt-auto inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary text-sm font-bold text-primary-foreground hover:opacity-90">
              <Download className="h-4 w-4" /> Download Android app (.apk)
            </a>
          </div>
          )}

          <p className="text-xs text-muted-foreground md:col-span-2">
            iPhone and iPad: open metsxmfanzone.com in Safari, tap Share, then Add to Home Screen.
          </p>
        </div>
      )}
    </section>
  );
}
