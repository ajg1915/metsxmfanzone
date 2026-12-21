// /api/share-image?src=<photo url> — the picture Facebook, X, iMessage, WhatsApp, etc. show for a shared
// article. Those apps cut every link picture to a wide 1200x630 box, so a tall or square phone photo
// loses heads and feet. Here the WHOLE photo is placed in the middle of a 1200x630 card, over a dimmed,
// stretched copy of itself, so nothing gets cut off.
import { ImageResponse } from "@vercel/og";

// Runs as a regular (Node) function: the picture library is too big for an Edge function.
export const config = { runtime: "nodejs", maxDuration: 20 };

// Only our own photos (no one can use this to make pictures from other sites).
const ALLOWED_HOSTS = ["media.metsxmfanzone.com", "metsxmfanzone.com", "www.metsxmfanzone.com", "rdmrxeplasttewtlfetc.supabase.co"];
const W = 1200;
const H = 630;

function toDataUrl(buf, type) {
  let bin = "";
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return `data:${type};base64,${btoa(bin)}`;
}

// Width and height straight from the file header (JPEG or PNG).
function imageSize(buf) {
  const b = new Uint8Array(buf);
  if (b[0] === 0x89 && b[1] === 0x50) {
    const v = new DataView(buf);
    return { w: v.getUint32(16), h: v.getUint32(20) };
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      const len = (b[i + 2] << 8) | b[i + 3];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
        return { h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8] };
      }
      i += 2 + len;
    }
  }
  return null;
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

  const res = await fetch(url.toString());
  if (!res.ok) return Response.redirect("https://metsxmfanzone.com/og-image.png?v=5", 302);
  const type = (res.headers.get("content-type") || "").split(";")[0].trim();
  const buf = await res.arrayBuffer();
  const size = imageSize(buf);
  // Anything we can't draw (WebP and the like): share the photo as it is.
  if (!size || !/^image\/(jpeg|jpg|png)$/.test(type)) return Response.redirect(url.toString(), 302);

  // Already wide like a share card: use it as is, a little cropping is fine.
  const ratio = size.w / size.h;
  const photo = toDataUrl(buf, type === "image/jpg" ? "image/jpeg" : type);

  // Fit the whole photo inside the card.
  const scale = Math.min(W / size.w, H / size.h);
  const pw = Math.round(size.w * scale);
  const ph = Math.round(size.h * scale);

  const node = {
    type: "div",
    props: {
      style: { width: W, height: H, display: "flex", position: "relative", backgroundColor: "#07111d", overflow: "hidden" },
      children: [
        ratio < 1.75
          ? {
              type: "img",
              props: {
                src: photo,
                width: W,
                height: Math.round((W / size.w) * size.h),
                style: { position: "absolute", left: 0, top: Math.round((H - (W / size.w) * size.h) / 2), opacity: 0.35 },
              },
            }
          : null,
        {
          type: "div",
          props: { style: { position: "absolute", left: 0, top: 0, width: W, height: H, backgroundColor: "rgba(7,17,29,0.45)" } },
        },
        {
          type: "img",
          props: {
            src: photo,
            width: pw,
            height: ph,
            style: { position: "absolute", left: Math.round((W - pw) / 2), top: Math.round((H - ph) / 2), boxShadow: "0 10px 40px rgba(0,0,0,0.6)" },
          },
        },
        {
          type: "div",
          props: { style: { position: "absolute", left: 0, bottom: 0, width: W, height: 8, backgroundColor: "#FF5910" } },
        },
      ].filter(Boolean),
    },
  };

  return new ImageResponse(node, {
    width: W,
    height: H,
    headers: { "Cache-Control": "public, max-age=86400, s-maxage=31536000, immutable" },
  });
}
