// Post-build pipeline: writes a real HTML file for every public page from the
// prerender templates (see prerender.js).
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

function run(cmd, args) {
  const res = spawnSync(cmd, args, { stdio: "inherit", shell: process.platform === "win32" });
  return res.status === 0;
}

// Every page is built from the prerender templates (no headless browser needed).
if (!run("node", ["prerender.js", "--postprocess"])) {
  console.error("prerender postprocess failed");
  process.exit(1);
}

// Blog articles are rendered on request by api/blog.js so that newly published
// and freshly edited posts are always correct. Remove the build-time article
// copies (dist/blog/<slug>/) so they can't shadow that route with stale content.
// The /blog listing page is served by api/blog-index.js, which adds the latest
// article links to the HTML for search engines. It loads the built page from
// dist/blog-shell.html, so move dist/blog/index.html there (if it stayed, the
// static file would be served first and the function would never run).
const indexHtmlPath = resolve("index.html"); // source template: react-snap may overwrite dist/index.html
const blogDir = resolve("dist/blog");
if (existsSync(blogDir)) {
  for (const name of readdirSync(blogDir)) {
    const entry = resolve(blogDir, name);
    if (statSync(entry).isDirectory()) rmSync(entry, { recursive: true, force: true });
  }
  console.log("removed dist/blog/<slug> article copies (served dynamically by /api/blog)");
  const blogIndex = resolve(blogDir, "index.html");
  if (existsSync(blogIndex)) {
    // A react-snap snapshot has the rendered app in #root and no insertion
    // marker; put the marker back so api/blog-index.js can add fresh links.
    let shell = readFileSync(blogIndex, "utf8");
    if (!shell.includes("<!--app-html-->")) {
      // Reuse the source template's static nav (index.html) after the marker.
      const tpl = existsSync(indexHtmlPath) ? readFileSync(indexHtmlPath, "utf8") : "";
      const nav = (tpl.match(/<!--app-html-->(<nav[\s\S]*?<\/nav>)/) || [])[1] || "";
      shell = shell.replace(/(<div id="root"[^>]*>)[\s\S]*?(<\/div>\s*<script)/i, (_m, open) => `${open}<!--app-html-->${nav}</div>\n<script`);
    }
    writeFileSync(resolve("dist/blog-shell.html"), shell);
    rmSync(blogIndex, { force: true });
    console.log("moved dist/blog/index.html to dist/blog-shell.html (served with links by /api/blog-index)");
  }
}

// Safety net: any URL that has no prerendered file (e.g. an article published
// after this build) must still load the app instead of a hosting 404 page.
// It is the empty, noindex app shell (not the home page), so unknown addresses answer
// a real 404 and the app shows its "Page not found" screen.
const shellHtml = resolve("dist/app-shell/index.html");
const indexHtml = resolve("dist/index.html");
const notFoundSource = existsSync(shellHtml) ? shellHtml : indexHtml;
if (existsSync(notFoundSource)) {
  copyFileSync(notFoundSource, resolve("dist/404.html"));
  console.log(`wrote dist/404.html from ${notFoundSource.includes("app-shell") ? "app shell" : "index.html"}`);
}
