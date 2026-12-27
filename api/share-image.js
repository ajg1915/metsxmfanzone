// /api/share-image?src=<photo url> — the picture Facebook, X, iMessage, WhatsApp, etc. show for a shared
// article. Those apps cut every link picture to a wide 1200x630 box, so a tall or square phone photo
// loses heads and feet. Here the WHOLE photo is placed in the middle of a 1200x630 card, over a blurred,
// dimmed copy of itself, so nothing gets cut off. Handles JPG, PNG, WebP, GIF and AVIF, and phone photos
// saved sideways (EXIF rotation).
import sharp from "sharp";

export const config = { runtime: "nodejs", maxDuration: 20 };

// Only our own photos (no one can use this to make pictures from other sites).
// Keep in step with OWN_IMAGE_HOSTS in api/_lib/article.js and src/components/FitImage.tsx.
const ALLOWED_HOSTS = ["media.metsxmfanzone.com", "metsxmfanzone.com", "www.metsxmfanzone.com", "rdmrxeplasttewtlfetc.supabase.co"];
const W = 1200;
const H = 630;
const BAR = 8; // orange line along the bottom; the photo sits above it
const FALLBACK = "https://metsxmfanzone.com/og-image.png?v=5";

export async function makeCard(input) {
  // Turn the photo upright first, then work from that.
  const upright = await sharp(input, { failOn: "none" })
    .rotate()
    .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#07111d" })
    .png({ compressionLevel: 1 })
    .toBuffer();
  const photo = await sharp(upright).resize(W, H - BAR, { fit: "inside" }).png({ compressionLevel: 1 }).toBuffer({ resolveWithObject: true });
  const backdrop = await sharp(upright).resize(W, H, { fit: "cover" }).blur(28).modulate({ brightness: 0.5 }).toBuffer();
  const bar = { create: { width: W, height: BAR, channels: 3, background: "#FF5910" } };
  return sharp(backdrop)
    .composite([
      { input: photo.data, left: Math.round((W - photo.info.width) / 2), top: Math.round((H - BAR - photo.info.height) / 2) },
      { input: bar, left: 0, top: H - BAR },
    ])
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer();
}

export async function GET(req) {
  const src = new URL(req.url).searchParams.get("src") || "";
  let url;
  try {
    url = new URL(src);
  } catch {
    return new Response("Bad picture", { status: 400 });
  }
  if (url.protocol !== "https:" || !ALLOWED_HOSTS.includes(url.hostname)) {
    return new Response("Not our picture", { status: 400 });
  }

  try {
    const res = await fetch(url.toString());
    if (!res.ok) return Response.redirect(FALLBACK, 302);
    const card = await makeCard(Buffer.from(await res.arrayBuffer()));
    return new Response(card, {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400, s-maxage=31536000, immutable" },
    });
  } catch (e) {
    console.error("share-image failed", url.toString(), e?.message);
    return Response.redirect(url.toString(), 302);
  }
}
