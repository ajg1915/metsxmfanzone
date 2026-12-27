import { cn } from "@/lib/utils";

/**
 * Shows the WHOLE photo inside a box of any shape (nothing cut off). The empty space around a tall or
 * square photo is filled with a blurred, dimmed copy of the same photo, so the card still looks full.
 * The parent sets the size and should be `relative overflow-hidden`.
 */
export function FitImage({ src, alt = "", className, lazy = false }: { src: string; alt?: string; className?: string; lazy?: boolean }) {
  return (
    <>
      <img
        src={src}
        alt=""
        aria-hidden="true"
        loading={lazy ? "lazy" : undefined}
        className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-xl"
      />
      <img
        src={src}
        alt={alt}
        loading={lazy ? "lazy" : undefined}
        className={cn("absolute inset-0 h-full w-full object-contain", className)}
      />
    </>
  );
}

const OWN_IMAGE_HOSTS = ["media.metsxmfanzone.com", "metsxmfanzone.com", "www.metsxmfanzone.com", "rdmrxeplasttewtlfetc.supabase.co"];

/** The 1200x630 picture used when an article is shared (see api/share-image.js). */
export function shareImageUrl(src?: string) {
  if (!src || src.startsWith("data:")) return src;
  const full = src.startsWith("http") ? src : `https://metsxmfanzone.com${src.startsWith("/") ? "" : "/"}${src}`;
  try {
    // The card maker only takes our own photos; pictures hosted elsewhere are shared as they are.
    if (!OWN_IMAGE_HOSTS.includes(new URL(full).hostname)) return full;
  } catch {
    return full;
  }
  return `https://metsxmfanzone.com/api/share-image?v=2&src=${encodeURIComponent(full)}`;
}
