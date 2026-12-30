import { Headphones, Maximize, MonitorPlay } from "lucide-react";
import { cn } from "@/lib/utils";
import { StreamIssueDialog } from "@/components/StreamIssueDialog";
import { usePlayerBridge, requestPlayerFullscreen } from "@/lib/playerBridge";
import { startListening, stopListening, useListenSession } from "@/lib/listenSession";

/**
 * Sits right under the live player: a Watch / Listen switch, and on phones a big
 * "Full screen" button. Cast to TV lives on the video player itself. Not shown in the TV app.
 */
export function PlayerActionBar({ className }: { className?: string }) {
  const player = usePlayerBridge();
  const listen = useListenSession();
  const tvMode = typeof document !== "undefined" && document.documentElement.classList.contains("tv-mode");
  if (tvMode || !player.source) return null;

  const listening = listen.active && listen.source === player.source;

  const seg = (active: boolean) =>
    cn(
      "flex min-h-[44px] items-center justify-center gap-2 rounded-lg text-sm font-bold transition-colors",
      active ? "bg-primary text-primary-foreground shadow-md shadow-primary/30" : "text-muted-foreground hover:text-foreground"
    );

  return (
    <div className={cn("flex flex-col gap-2.5 px-4 sm:px-0 md:flex-row md:items-center", className)}>
      <div
        role="group"
        aria-label="Watch or listen"
        data-guide="stream-listen"
        className="grid grid-cols-2 gap-1 rounded-xl border border-border/60 bg-card p-1 md:w-72"
      >
        <button type="button" aria-pressed={!listening} onClick={() => listening && stopListening()} className={seg(!listening)}>
          <MonitorPlay className="h-4 w-4" /> Watch
        </button>
        <button
          type="button"
          aria-pressed={listening}
          onClick={() => !listening && startListening({ source: player.source, title: player.title })}
          className={seg(listening)}
        >
          <Headphones className="h-4 w-4" /> Listen
        </button>
      </div>

      {listening ? (
        <p className="text-xs text-muted-foreground md:ml-2">Audio only · uses less data · keeps playing when your phone is locked</p>
      ) : (
        <div className="flex gap-2 md:hidden [&>*]:flex-1">
          <button
            type="button"
            onClick={requestPlayerFullscreen}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-border bg-card text-sm font-bold text-foreground"
          >
            <Maximize className="h-5 w-5" /> Full screen
          </button>
        </div>
      )}
      <div className="self-center md:ml-auto">
        <StreamIssueDialog streamId={player.streamId} streamTitle={player.title || "Live Stream"} video={document.querySelector<HTMLVideoElement>(".stream-player video")} />
      </div>
    </div>
  );
}

export default PlayerActionBar;
