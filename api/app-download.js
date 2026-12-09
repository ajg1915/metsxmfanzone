// Serves /tv-app and /phone-app: the latest app file, straight from our own address.
// Fire TV's Downloader app (code 1297199) and phones get a plain download here, with no
// GitHub redirect in between. The file itself still comes from the GitHub release.

export const config = { runtime: "edge" };

const FILES = {
  tv: { url: "https://github.com/ajg1915/metsxmfanzone/releases/download/tv-app/MetsXMFanZone-TV.apk", name: "MetsXMFanZone-TV.apk" },
  phone: { url: "https://github.com/ajg1915/metsxmfanzone/releases/download/android-app/MetsXMFanZone.apk", name: "MetsXMFanZone.apk" },
};

export default async function handler(req) {
  const which = new URL(req.url).searchParams.get("app") === "phone" ? "phone" : "tv";
  const file = FILES[which];
  const upstream = await fetch(file.url, { redirect: "follow", headers: { "User-Agent": "MetsXMFanZone-app-download" } });
  if (!upstream.ok || !upstream.body) {
    return new Response("The app download is not available right now. Please try again in a minute.", {
      status: 502,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  const headers = new Headers({
    "Content-Type": "application/vnd.android.package-archive",
    "Content-Disposition": `attachment; filename="${file.name}"`,
    "Cache-Control": "no-store",
  });
  const len = upstream.headers.get("content-length");
  if (len) headers.set("Content-Length", len);
  return new Response(upstream.body, { status: 200, headers });
}
