// policy-notices — Cloudflare Worker for MetsXMFanZone
// Emails every member when the Terms of Service or Privacy Policy changes.
//
// How it knows: the site publishes https://metsxmfanzone.com/policy-versions.json
// (from src/data/policy-versions.json). Each policy has an "updated" date and a short
// "summary" of what changed. Every hour this worker reads that file. When a policy's
// date is different from the one it saw last, it emails everyone with an account,
// once, automatically. Changing only the summary sends nothing.
//
// Paste this whole file into: Cloudflare dashboard → Workers & Pages → Create →
// Worker → name it "policy-notices" → Deploy → Edit code → replace everything → Deploy.
//
// Then (Workers → policy-notices → Settings):
//   Bindings → Add → D1 database
//       Variable name   DB
//       D1 database     policy-notices
//   Variables and Secrets → Add (type Secret)
//       SUPABASE_SERVICE_ROLE_KEY   reads member emails (read only, nothing is written to Supabase)
//       RESEND_API_KEY              sends the emails
//   Triggers → Cron Triggers → Add →  23 * * * *   (every hour, at :23)
//
//   GET  /admin/status            admin: policies, recent sends
//   GET  /admin/preview           admin: the email as it would go out now (HTML)
//   POST /admin/test              admin: send that email to your own address only
//   POST /admin/check             admin: run the hourly check now
//   GET|POST /stop?e=&k=          unsubscribe link in the email (one-click too)

const SUPABASE_URL = "https://rdmrxeplasttewtlfetc.supabase.co";
const ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJkbXJ4ZXBsYXN0dGV3dGxmZXRjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjE3NTIyNjAsImV4cCI6MjA3NzMyODI2MH0.P5msjdR8tgbx-rL2ifeSjqW1jvFzKtPNT4oapJIAkJA";
const SITE = "https://metsxmfanzone.com";
const VERSIONS_URL = `${SITE}/policy-versions.json`;
const FROM = "MetsXMFanZone <noreply@metsxmfanzone.com>";
const REPLY_TO = "support@metsxmfanzone.com";
const SELF = "https://policy-notices.metsxmfan.workers.dev";
const PER_RUN = 300; // emails per hourly run (3 Resend batch calls); bigger lists finish over the next hours

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, authorization",
};
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const html = (body, status = 200) =>
  new Response(body, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
const now = () => new Date().toISOString();
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const niceDate = (ymd) =>
  new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

// ---------- signed unsubscribe links ----------
async function sign(env, email) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(`mxf-policy-v1:${env.SUPABASE_SERVICE_ROLE_KEY}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(email.toLowerCase()));
  return [...new Uint8Array(sig)].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
}
const stopUrl = async (env, email) => `${SELF}/stop?e=${encodeURIComponent(email)}&k=${await sign(env, email)}`;

// ---------- Supabase (read only) ----------
async function me(req) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}` } });
  if (!r.ok) return null;
  const u = await r.json();
  if (!u?.id) return null;
  const roles = await fetch(
    `${SUPABASE_URL}/rest/v1/user_roles?select=role&user_id=eq.${encodeURIComponent(u.id)}&role=eq.admin&limit=1`,
    { headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}` } },
  ).then((x) => (x.ok ? x.json() : []));
  return Array.isArray(roles) && roles.length ? { id: u.id, email: u.email || "" } : null;
}

async function sbAll(env, table, select, filter = "") {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=${select}${filter}`, {
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        Range: `${from}-${from + 999}`,
      },
    });
    if (!r.ok) throw new Error(`Supabase ${table} ${r.status}`);
    const rows = await r.json();
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}

/** Everyone with an account, minus anyone who unsubscribed (here or in the site's suppression list). */
async function recipients(env) {
  const profiles = await sbAll(env, "profiles", "email", "&email=not.is.null");
  let suppressed = [];
  try {
    suppressed = await sbAll(env, "suppressed_emails", "email");
  } catch {
    /* table missing: no site-wide unsubscribes */
  }
  const { results: opted } = await env.DB.prepare("SELECT email FROM optout").all();
  const skip = new Set([...suppressed.map((s) => s.email), ...opted.map((o) => o.email)].map((e) => String(e).trim().toLowerCase()));
  const seen = new Set();
  const list = [];
  for (const p of profiles) {
    const e = String(p.email || "").trim().toLowerCase();
    if (!e || !e.includes("@") || skip.has(e) || seen.has(e)) continue;
    seen.add(e);
    list.push(e);
  }
  return list;
}

// ---------- the email ----------
function subjectFor(items) {
  const names = items.map((i) => i.name);
  return names.length === 1 ? `We've updated our ${names[0]}` : `We've updated our ${names.join(" and ")}`;
}

async function renderEmail(env, items, to) {
  const stop = to ? await stopUrl(env, to) : `${SELF}/stop`;
  const blocks = items
    .map(
      (i) => `
      <tr><td style="padding:0 0 18px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0f1a33;border:1px solid rgba(255,255,255,0.08);border-radius:12px;">
          <tr><td style="padding:18px 18px 6px;">
            <p style="margin:0;color:#FF5910;font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;">${esc(i.name)}</p>
            <p style="margin:4px 0 0;color:#9aa3b2;font-size:13px;">Updated ${esc(niceDate(i.updated))}</p>
          </td></tr>
          ${i.summary ? `<tr><td style="padding:8px 18px 4px;color:#d1d5db;font-size:15px;line-height:1.6;">${esc(i.summary)}</td></tr>` : ""}
          <tr><td style="padding:12px 18px 18px;">
            <a href="${SITE}${esc(i.path)}" style="display:inline-block;background:#FF5910;color:#ffffff;text-decoration:none;padding:11px 22px;border-radius:10px;font-weight:700;font-size:14px;">Read the ${esc(i.name)}</a>
          </td></tr>
        </table>
      </td></tr>`,
    )
    .join("");
  const subject = subjectFor(items);
  const htmlBody = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><meta name="color-scheme" content="dark light" /></head>
<body style="margin:0;padding:0;background:#07111d;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(subject)}. Here's what changed.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#07111d;padding:20px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#0b1830;border:1px solid rgba(255,255,255,0.08);border-radius:14px;padding:26px 24px;">
  <tr><td align="center" style="padding-bottom:16px;"><a href="${SITE}"><img src="${SITE}/metsxmfanzone-logo.png" alt="MetsXMFanZone" width="96" style="width:96px;height:auto;display:block;margin:0 auto;" /></a></td></tr>
  <tr><td style="padding:0 0 10px;"><h1 style="margin:0;color:#ffffff;font-size:22px;line-height:1.3;font-weight:800;text-align:center;">${esc(subject)}</h1></td></tr>
  <tr><td style="padding:0 0 20px;color:#d1d5db;font-size:15px;line-height:1.65;text-align:center;">We made some changes and want you to know about them. Here's what's new:</td></tr>
  ${blocks}
  <tr><td style="padding:4px 0 18px;color:#9aa3b2;font-size:13px;line-height:1.6;text-align:center;">By continuing to use MetsXMFanZone, you agree to the updated terms. Questions? Just reply to this email.</td></tr>
  <tr><td style="border-top:1px solid rgba(255,255,255,0.08);padding-top:16px;text-align:center;">
    <p style="margin:0 0 6px;color:#FF5910;font-size:13px;font-weight:700;">Let's Go Mets!</p>
    <p style="margin:0 0 8px;color:#7a828f;font-size:11px;line-height:1.5;">You're getting this because you have a MetsXMFanZone account.<br /><a href="${esc(stop)}" style="color:#7a828f;">Unsubscribe from policy update emails</a></p>
    <a href="${SITE}" style="color:#FF5910;font-size:11px;text-decoration:none;">metsxmfanzone.com</a>
  </td></tr>
</table></td></tr></table></body></html>`;
  const text = [
    subject,
    "",
    "We made some changes and want you to know about them. Here's what's new:",
    "",
    ...items.flatMap((i) => [`${i.name} (updated ${niceDate(i.updated)})`, i.summary || "", `Read it: ${SITE}${i.path}`, ""]),
    "By continuing to use MetsXMFanZone, you agree to the updated terms. Questions? Just reply to this email.",
    "",
    `Unsubscribe from policy update emails: ${stop}`,
  ].join("\n");
  return { subject, html: htmlBody, text, stop };
}

async function sendBatch(env, items, emails) {
  const payload = [];
  for (const to of emails) {
    const m = await renderEmail(env, items, to);
    payload.push({
      from: FROM,
      to: [to],
      reply_to: REPLY_TO,
      subject: m.subject,
      html: m.html,
      text: m.text,
      headers: { "List-Unsubscribe": `<${m.stop}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    });
  }
  const r = await fetch("https://api.resend.com/emails/batch", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await r.text();
  if (!r.ok) throw new Error(`Resend ${r.status}: ${body.slice(0, 300)}`);
}

// ---------- the hourly check ----------
async function readVersions() {
  const r = await fetch(`${VERSIONS_URL}?t=${Date.now()}`, { cf: { cacheTtl: 0 } });
  if (!r.ok) throw new Error(`policy-versions.json ${r.status}`);
  const data = await r.json();
  return Object.entries(data)
    .filter(([, v]) => v && /^\d{4}-\d{2}-\d{2}$/.test(v.updated || ""))
    .map(([id, v]) => ({ id, name: String(v.name || id), path: String(v.path || "/"), updated: v.updated, summary: String(v.summary || "") }));
}

async function detectChanges(env) {
  const versions = await readVersions();
  const changed = [];
  for (const v of versions) {
    const row = await env.DB.prepare("SELECT updated FROM policies WHERE id = ?").bind(v.id).first();
    if (!row) {
      // First time we see this policy: remember it, email nobody.
      await env.DB.prepare("INSERT INTO policies (id,name,path,updated,summary,seen_at) VALUES (?,?,?,?,?,?)")
        .bind(v.id, v.name, v.path, v.updated, v.summary, now()).run();
      continue;
    }
    await env.DB.prepare("UPDATE policies SET name=?, path=?, updated=?, summary=?, seen_at=? WHERE id=?")
      .bind(v.name, v.path, v.updated, v.summary, now(), v.id).run();
    if (row.updated !== v.updated) changed.push(v);
  }
  if (changed.length) {
    const key = changed.map((c) => `${c.id}@${c.updated}`).sort().join("|");
    await env.DB.prepare("INSERT OR IGNORE INTO runs (change_key, items, created_at) VALUES (?,?,?)")
      .bind(key, JSON.stringify(changed), now()).run();
  }
  return changed;
}

async function sendPending(env) {
  const run = await env.DB.prepare("SELECT * FROM runs WHERE finished_at IS NULL ORDER BY id LIMIT 1").first();
  if (!run) return { sent: 0 };
  const items = JSON.parse(run.items);
  const all = await recipients(env);
  const { results: done } = await env.DB.prepare("SELECT email FROM sent WHERE run_id = ?").bind(run.id).all();
  const doneSet = new Set(done.map((d) => d.email));
  const todo = all.filter((e) => !doneSet.has(e));
  await env.DB.prepare("UPDATE runs SET total = ? WHERE id = ?").bind(all.length, run.id).run();

  let sent = 0;
  let failed = 0;
  let lastError = null;
  for (let i = 0; i < Math.min(todo.length, PER_RUN); i += 100) {
    const chunk = todo.slice(i, Math.min(i + 100, PER_RUN));
    let ok = 1;
    try {
      await sendBatch(env, items, chunk);
      sent += chunk.length;
    } catch (e) {
      ok = 0;
      failed += chunk.length;
      lastError = String(e?.message || e);
    }
    const stmt = env.DB.prepare("INSERT OR REPLACE INTO sent (run_id, email, ok, at) VALUES (?,?,?,?)");
    await env.DB.batch(chunk.map((e) => stmt.bind(run.id, e, ok, now())));
    if (!ok) break; // try the rest next hour
  }
  const remaining = todo.length - sent - failed;
  await env.DB.prepare(
    "UPDATE runs SET sent = sent + ?, failed = failed + ?, last_error = ?, finished_at = CASE WHEN ? <= 0 THEN ? ELSE NULL END WHERE id = ?",
  ).bind(sent, failed, lastError, remaining, now(), run.id).run();
  return { run: run.id, sent, failed, remaining };
}

async function hourly(env) {
  const changed = await detectChanges(env);
  const result = await sendPending(env);
  return { changed: changed.map((c) => c.id), ...result };
}

// ---------- unsubscribe page ----------
const page = (title, body) => `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1" /><title>${esc(title)}</title></head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#07111d;color:#e8edf7;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:20px;">
<div style="max-width:420px;width:100%;background:#0b1830;border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:28px;text-align:center;">
<img src="${SITE}/metsxmfanzone-logo.png" alt="" width="80" style="width:80px;height:auto;margin:0 auto 12px;display:block;" />${body}</div></body></html>`;

async function handleStop(req, env, url) {
  const e = String(url.searchParams.get("e") || "").trim().toLowerCase();
  const k = url.searchParams.get("k") || "";
  if (!e || k !== (await sign(env, e))) {
    return html(page("Link not valid", `<h1 style="font-size:20px;margin:0 0 8px;">This link isn't valid</h1><p style="color:#aab6cc;">Please use the unsubscribe link from your most recent email.</p>`), 400);
  }
  if (req.method === "POST") {
    await env.DB.prepare("INSERT OR REPLACE INTO optout (email, at) VALUES (?, ?)").bind(e, now()).run();
    return html(page("Unsubscribed", `<h1 style="font-size:20px;margin:0 0 8px;">You're unsubscribed</h1><p style="color:#aab6cc;">${esc(e)} won't get policy update emails anymore.</p><a href="${SITE}" style="color:#FF5910;">Back to MetsXMFanZone</a>`));
  }
  // GET shows a button; the form POST does the unsubscribe (so link scanners can't).
  return html(page("Unsubscribe", `<h1 style="font-size:20px;margin:0 0 8px;">Stop policy update emails?</h1><p style="color:#aab6cc;">For ${esc(e)}</p>
<form method="POST"><button style="margin-top:12px;background:#FF5910;color:#fff;border:0;border-radius:10px;padding:12px 22px;font-weight:700;font-size:15px;cursor:pointer;">Unsubscribe</button></form>`));
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
    if (url.pathname === "/stop") return handleStop(req, env, url);

    if (url.pathname.startsWith("/admin/")) {
      const admin = await me(req);
      if (!admin) return json({ error: "Admins only" }, 403);
      try {
        if (url.pathname === "/admin/status") {
          const { results: policies } = await env.DB.prepare("SELECT * FROM policies ORDER BY id").all();
          const { results: runs } = await env.DB.prepare(
            "SELECT id, items, created_at, finished_at, total, sent, failed, last_error FROM runs ORDER BY id DESC LIMIT 10",
          ).all();
          const optouts = await env.DB.prepare("SELECT COUNT(*) AS n FROM optout").first();
          return json({ policies, runs: runs.map((r) => ({ ...r, items: JSON.parse(r.items) })), optouts: optouts?.n || 0 });
        }
        const { results: policies } = await env.DB.prepare("SELECT * FROM policies ORDER BY id").all();
        if (url.pathname === "/admin/preview") {
          return json({ ...(await renderEmail(env, policies, admin.email)) });
        }
        if (url.pathname === "/admin/test" && req.method === "POST") {
          const m = await renderEmail(env, policies, admin.email);
          const r = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
            body: JSON.stringify({ from: FROM, to: [admin.email], reply_to: REPLY_TO, subject: `[TEST] ${m.subject}`, html: m.html, text: m.text }),
          });
          if (!r.ok) return json({ error: `Resend ${r.status}: ${(await r.text()).slice(0, 200)}` }, 502);
          return json({ ok: true, to: admin.email });
        }
        if (url.pathname === "/admin/check" && req.method === "POST") {
          return json(await hourly(env));
        }
      } catch (e) {
        return json({ error: String(e?.message || e) }, 500);
      }
      return json({ error: "Not found" }, 404);
    }
    return json({ ok: true, service: "policy-notices" });
  },

  async scheduled(_event, env, ctx) {
    ctx.waitUntil(hourly(env).catch((e) => console.error("policy-notices:", e)));
  },
};
