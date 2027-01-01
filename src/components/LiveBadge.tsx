import { cn } from "@/lib/utils";

/** The LIVE mark used across the site. It switches between red and green while something is on air (see .live-flash in index.css). */
export default function LiveBadge({ className, label = "LIVE" }: { className?: string; label?: string }) {
  return (
    <span className={cn("live-flash inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-extrabold leading-tight tracking-wider text-white", className)}>
      <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-white" />
      {label}
    </span>
  );
}
