import { cn } from "@/lib/utils";

/**
 * Article photo that fills its box on every screen (no bars or blur at the sides). It stays centered left to right
 * and is held near the top, where heads are, so when a tall photo has to be trimmed it loses the bottom, not the face.
 * The parent sets the size and should be `relative overflow-hidden`.
 */
export function FitImage({ src, alt = "", className, lazy = false }: { src: string; alt?: string; className?: string; lazy?: boolean }) {
  return (
    <img
      src={src}
      alt={alt}
      loading={lazy ? "lazy" : undefined}
      className={cn("absolute inset-0 h-full w-full object-cover object-[50%_5%]", className)}
    />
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
