// member-feedback — Cloudflare Worker for MetsXMFanZone
// "How is the service?" Love it / Like it / Needs improvement.
// Answers, email log and settings live in the D1 database "member-feedback" (not Supabase).
// Supabase is only READ (who is a member, their name/email, last sign-in). Nothing is written there.
//
// Paste this whole file into: Cloudflare dashboard → Workers & Pages → Create →
// Worker → name it "member-feedback" → Deploy → Edit code → replace everything → Deploy.
//
// Then (Workers → member-feedback → Settings):
//   Bindings → Add → D1 database    Variable name FEEDBACK    Database member-feedback
//   Variables and Secrets → Add (type Secret):
//       SUPABASE_SERVICE_ROLE_KEY   Supabase → Project Settings → API Keys → service_role (read-only use here)
//       RESEND_API_KEY              your Resend key (sends the feedback emails)
//   Optional (type Text):
//       OWNER_EMAIL                 where "Needs improvement" answers go (default ajg1915@gmail.com)
//   Triggers → Cron Triggers → Add:  17 * * * *     (every hour; member emails go out once a day at 10am ET)
//
// Member emails start in TEST MODE: nothing goes to members until you press
// "Turn on member emails" on the admin Feedback page (/admin/feedback).
//
// Site (signed-in member, Bearer token):
//   GET  /me              { show, answered, rating }   show = member 3+ days and not answered yet
//   POST /answer          { rating: love|like|improve, comment? }
// Email links (signed, no sign-in needed; served on metsxmfanzone.com/service-feedback/...):
//   GET  /r?u&a&k&t       one-tap answer page      POST /r   save answer / comment
//   GET  /stop?u&t        stop these emails page    POST /stop  (also one-click List-Unsubscribe)
// Admin (signed-in admin):
//   GET  /admin/summary   counts, answers, emails sent, mode, who would get an email today
//   POST /admin/mode      { live: true|false }
//   POST /admin/test      sends you one of each email (day 3, day 7, we miss you)

const SUPABASE_URL = "https://rdmrxeplasttewtlfetc.supabase.co";
// Publishable (public) key of the MetsXMFanZone-app project.
const ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJkbXJ4ZXBsYXN0dGV3dGxmZXRjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjE3NTIyNjAsImV4cCI6MjA3NzMyODI2MH0.P5msjdR8tgbx-rL2ifeSjqW1jvFzKtPNT4oapJIAkJA";
const SITE = "https://metsxmfanzone.com";
const PUBLIC_BASE = `${SITE}/service-feedback`; // Vercel rewrite → this Worker
const ARTICLES_API = "https://articles-api.metsxmfan.workers.dev";
const LOGO = `${SITE}/metsxmfanzone-logo.png`;
const FROM = "MetsXMFanZone <noreply@metsxmfanzone.com>";
const REPLY_TO = "support@metsxmfanzone.com";
const MEMBER_PLANS = ["premium", "annual", "weekly", "trial"];
const PLAN_LABEL = { premium: "Monthly", annual: "Yearly", weekly: "Weekly", trial: "Trial" };
const RATINGS = ["love", "like", "improve"];
const RATING_LABEL = { love: "Love it", like: "Like it", improve: "Needs improvement" };
const SOURCE_LABEL = { site: "Site card", day3: "Day 3 email", day7: "Day 7 email", miss: "We miss you email" };
const DAY = 86400000;
const SEND_HOUR_ET = 10;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, authorization",
};
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clean = (v, max) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").trim().slice(0, max);
const nowIso = () => new Date().toISOString();
const firstName = (name, email) => (clean(name, 80).split(/\s+/)[0] || String(email || "").split("@")[0] || "there").slice(0, 30);
const validUid = (u) => /^[0-9a-f-]{36}$/i.test(String(u || ""));

// ---------- Supabase (read only) ----------
async function whoAmI(request) {
  const auth = request.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) return null;
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}` } });
    if (!r.ok) return null;
    const u = await r.json();
    return u?.id ? { id: u.id, email: u.email || "", created_at: u.created_at, name: u.user_metadata?.full_name || "", token } : null;
  } catch {
    return null;
  }
}

function service(env) {
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY secret");
  const headers = { apikey: key, Authorization: `Bearer ${key}` };
  return async (path) => {
    const r = await fetch(`${SUPABASE_URL}${path}`, { headers });
    if (!r.ok) throw new Error(`supabase ${path.split("?")[0]} ${r.status}`);
    return r.json();
  };
}

async function isAdmin(env, me) {
  try {
    const rows = await service(env)(`/rest/v1/user_roles?select=role&user_id=eq.${me.id}&role=eq.admin&limit=1`);
    return Array.isArray(rows) && rows.length > 0;
  } catch {
    return false;
  }
}

// Active member subscriptions → Map(user_id → { plan, start })
async function activeMembers(env, ids) {
  const get = service(env);
  let q = `/rest/v1/subscriptions?select=user_id,plan_type,start_date,created_at&status=eq.active&plan_type=in.(${MEMBER_PLANS.join(",")})&limit=5000`;
  if (ids) q += `&user_id=in.(${ids.join(",")})`;
  const rows = await get(q);
  const out = new Map();
  for (const r of rows) {
    const start = Date.parse(r.start_date || r.created_at || "") || Date.now();
    const prev = out.get(r.user_id);
    if (!prev || start < prev.start) out.set(r.user_id, { plan: r.plan_type, start });
  }
  return out;
}

async function profiles(env, ids) {
  const out = new Map();
  for (let i = 0; i < ids.length; i += 150) {
    const chunk = ids.slice(i, i + 150);
    const rows = await service(env)(`/rest/v1/profiles?select=id,email,full_name&id=in.(${chunk.join(",")})`);
    for (const p of rows) out.set(p.id, { email: p.email || "", name: p.full_name || "" });
  }
  return out;
}

async function lastSignIns(env) {
  const out = new Map();
  for (let page = 1; page <= 10; page++) {
    const body = await service(env)(`/auth/v1/admin/users?page=${page}&per_page=1000`);
    const users = Array.isArray(body) ? body : body.users || [];
    for (const u of users) {
      out.set(u.id, { email: u.email || "", last: Date.parse(u.last_sign_in_at || "") || 0 });
    }
    if (users.length < 1000) break;
  }
  return out;
}

// ---------- D1 ----------
async function getSetting(env, key, fallback = null) {
  const row = await env.FEEDBACK.prepare("SELECT value FROM settings WHERE key = ?").bind(key).first();
  return row ? row.value : fallback;
}
const setSetting = (env, key, value) =>
  env.FEEDBACK.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(key, String(value)).run();

async function ensureSchema(env) {
  await env.FEEDBACK.prepare("CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)").run();
}

async function saveAnswer(env, { userId, email, name, plan, rating, comment, source }) {
  const now = nowIso();
  const existing = await env.FEEDBACK.prepare("SELECT rating, comment, notified FROM answers WHERE user_id = ?").bind(userId).first();
  const newComment = comment ? clean(comment, 2000) : existing && existing.rating === rating ? existing.comment : "";
  // A new or changed "Needs improvement" (or a new comment) needs to reach Anthony again.
  const changed = !existing || existing.rating !== rating || (newComment && newComment !== existing.comment);
  const notified = rating === "improve" ? (changed ? 0 : existing.notified) : 1;
  await env.FEEDBACK.prepare(
    `INSERT INTO answers (user_id, email, name, plan, rating, comment, source, notified, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET email = excluded.email, name = excluded.name, plan = excluded.plan,
       rating = excluded.rating, comment = excluded.comment, source = excluded.source,
       notified = excluded.notified, updated_at = excluded.updated_at`,
  )
    .bind(userId, email || "", name || "", plan || "", rating, newComment, source, notified, now, now)
    .run();
  return { comment: newComment, notified };
}

async function memberInfo(env, userId) {
  const [subs, profs] = await Promise.all([activeMembers(env, [userId]), profiles(env, [userId])]);
  const s = subs.get(userId);
  const p = profs.get(userId) || { email: "", name: "" };
  return { plan: s ? s.plan : "", start: s ? s.start : 0, email: p.email, name: p.name };
}

// ---------- signed links ----------
async function sign(env, text) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(`mxf-feedback-v1:${env.SUPABASE_SERVICE_ROLE_KEY || ""}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(sig).slice(0, 18))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function verify(env, uid, t) {
  if (!validUid(uid) || !t) return false;
  const good = await sign(env, uid);
  if (good.length !== t.length) return false;
  let d = 0;
  for (let i = 0; i < good.length; i++) d |= good.charCodeAt(i) ^ t.charCodeAt(i);
  return d === 0;
}
async function links(env, uid, kind) {
  const t = await sign(env, uid);
  const q = (a) => `${PUBLIC_BASE}/r?${new URLSearchParams({ u: uid, a, k: kind, t })}`;
  return { love: q("love"), like: q("like"), improve: q("improve"), stop: `${PUBLIC_BASE}/stop?${new URLSearchParams({ u: uid, t })}` };
}

// ---------- emails ----------
const EMAIL_COPY = {
  day3: {
    subject: (n) => `${n}, quick question: how's MetsXMFanZone so far?`,
    preheader: "One tap tells us how we're doing.",
    intro: (n) => `Hi ${esc(n)}, you've been a MetsXMFanZone member for 3 days. We'd love to know how it's going. One tap is all it takes:`,
  },
  day7: {
    subject: () => "Got 5 seconds? Tell us how we're doing",
    preheader: "Love it, like it, or something to fix? One tap.",
    intro: (n) => `Hi ${esc(n)}, we asked a few days ago and didn't hear back, no worries. If you've got 5 seconds, tap the answer that fits:`,
  },
  miss: {
    subject: () => "We miss you at MetsXMFanZone",
    preheader: "Here's what's new on the site.",
    intro: (n) => `Hi ${esc(n)}, we haven't seen you on MetsXMFanZone in a couple of weeks, and the fan zone isn't the same without you.`,
  },
};

const btn = (href, label, bg, border) =>
  `<tr><td style="padding:0 0 10px"><a href="${esc(href)}" style="display:block;text-align:center;padding:16px;border-radius:12px;background:${bg};border:2px solid ${border};color:#ffffff;font-size:18px;font-weight:800;text-decoration:none;font-family:Arial,Helvetica,sans-serif">${label}</a></td></tr>`;

async function latestArticles() {
  try {
    const r = await fetch(`${ARTICLES_API}/posts?limit=3`);
    if (!r.ok) return [];
    const b = await r.json();
    return (b.posts || []).slice(0, 3).map((p) => ({ title: p.title, url: `${SITE}/blog/${p.slug}` }));
  } catch {
    return [];
  }
}

function renderEmail({ kind, name, l, ask, news }) {
  const c = EMAIL_COPY[kind];
  const buttons = ask
    ? `<tr><td style="padding:6px 0 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${btn(l.love, "Love it", "#1d4f91", "#4f8fe0")}${btn(l.like, "Like it", "#173c6b", "#33598c")}${btn(l.improve, "Needs improvement", "#3a1a0c", "#ff5910")}
</table></td></tr>
<tr><td style="padding:4px 0 14px;color:#9fb0c8;font-size:14px;line-height:1.5">Picked "Needs improvement"? You'll get a short box to tell us what to fix, and it goes straight to Anthony.</td></tr>`
    : "";
  const newsRows =
    kind === "miss" && news.length
      ? `<tr><td style="padding:4px 0 6px;color:#ffffff;font-size:16px;font-weight:800">New on the site</td></tr>` +
        news.map((a) => `<tr><td style="padding:0 0 8px;font-size:15px;line-height:1.4"><a href="${esc(a.url)}" style="color:#ff7a3d;text-decoration:none;font-weight:700">${esc(a.title)}</a></td></tr>`).join("") +
        `<tr><td style="padding:6px 0 18px"><a href="${SITE}/" style="display:inline-block;background:#ff5910;color:#ffffff;text-decoration:none;padding:13px 28px;border-radius:24px;font-weight:800;font-size:15px">Come back to the fan zone</a></td></tr>` +
        (ask ? `<tr><td style="padding:6px 0 10px;color:#e8eef7;font-size:16px;font-weight:700">And while you're here: how is the service?</td></tr>` : "")
      : "";
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><title>How is the service?</title></head>
<body style="margin:0;padding:0;background:#06101c;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(c.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#06101c"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#07111d;border:1px solid #1d3550;border-radius:14px;overflow:hidden">
<tr><td align="center" style="background:#002d72;border-bottom:4px solid #ff5910;padding:14px 24px"><a href="${SITE}" style="text-decoration:none"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="padding-right:10px;vertical-align:middle"><img src="${LOGO}" alt="MetsXMFanZone logo" width="52" style="display:block;border:0;height:auto;width:52px"></td>
<td style="vertical-align:middle;font-family:'Arial Black',Arial,Helvetica,sans-serif;font-size:22px;font-weight:900;letter-spacing:.5px;color:#ffffff;white-space:nowrap">METS<span style="color:#ff5910">XM</span>FANZONE</td>
</tr></table></a></td></tr>
<tr><td style="padding:28px 28px 10px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td style="padding:0 0 14px"><h1 style="margin:0;color:#ffffff;font-family:'Arial Black',Arial,Helvetica,sans-serif;font-size:30px;line-height:1.05;text-transform:uppercase">${kind === "miss" ? "We miss you" : "How is the service?"}</h1></td></tr>
<tr><td style="padding:0 0 16px;color:#c3d1e6;font-size:17px;line-height:1.5">${c.intro(name)}</td></tr>
${newsRows}${buttons}
<tr><td style="padding:4px 0 22px;color:#e8eef7;font-size:16px;line-height:1.5">Thanks for being part of the fan zone. LGM!<br><b>Anthony, MetsXMFanZone</b></td></tr>
</table></td></tr>
<tr><td style="border-top:1px solid #1d3550;padding:16px 28px;color:#7f93b2;font-size:12px;line-height:1.6">You're getting this because you're a MetsXMFanZone member. <a href="${esc(l.stop)}" style="color:#ff7a3d">Unsubscribe from these emails</a><br>Not affiliated with MLB or the New York Mets.</td></tr>
</table></td></tr></table></body></html>`;
}

async function sendMail(env, { to, subject, html, unsub }) {
  if (!env.RESEND_API_KEY) throw new Error("Missing RESEND_API_KEY secret");
  const headers = unsub ? { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : undefined;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [to], reply_to: REPLY_TO, subject, html, ...(headers ? { headers } : {}) }),
  });
  if (!r.ok) throw new Error(`resend ${r.status}: ${(await r.text()).slice(0, 200)}`);
}

async function buildEmail(env, { kind, userId, name, ask, news }) {
  const l = await links(env, userId, kind);
  const n = firstName(name, "");
  return { subject: EMAIL_COPY[kind].subject(n), html: renderEmail({ kind, name: n, l, ask, news }), unsub: l.stop };
}

// Tell Anthony about "Needs improvement" answers.
async function notifyOwner(env, rows) {
  if (!rows.length) return 0;
  const to = env.OWNER_EMAIL || "ajg1915@gmail.com";
  const items = rows
    .map(
      (r) => `<tr><td style="padding:12px 0;border-bottom:1px solid #1d3550"><b style="color:#ffffff">${esc(r.name || r.email || "A member")}</b>
<span style="color:#8b99ab">· ${esc(PLAN_LABEL[r.plan] || r.plan || "Member")} · ${esc(SOURCE_LABEL[r.source] || r.source)}</span><br>
<span style="color:#8b99ab">${esc(r.email)}</span><br>
<span style="color:#e8eef7">${r.comment ? esc(r.comment).replace(/\n/g, "<br>") : "<i>No details written yet.</i>"}</span></td></tr>`,
    )
    .join("");
  const html = `<!DOCTYPE html><html><body style="margin:0;background:#06101c;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#0c1c2c;border:1px solid #1d3550;border-top:3px solid #ff5910;border-radius:12px">
<tr><td style="padding:20px 24px 6px;color:#ff7a3d;font-size:12px;font-weight:800;letter-spacing:2px;text-transform:uppercase">Member feedback</td></tr>
<tr><td style="padding:0 24px 8px;color:#ffffff;font-size:22px;font-weight:800">${rows.length === 1 ? "A member said: Needs improvement" : `${rows.length} members said: Needs improvement`}</td></tr>
<tr><td style="padding:0 24px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:15px;line-height:1.5">${items}</table></td></tr>
<tr><td style="padding:6px 24px 22px"><a href="${SITE}/admin/feedback" style="display:inline-block;background:#ff5910;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:22px;font-weight:700">Open Member Feedback</a></td></tr>
</table></td></tr></table></body></html>`;
  await sendMail(env, { to, subject: rows.length === 1 ? `Needs improvement: ${rows[0].name || rows[0].email || "a member"}` : `${rows.length} "Needs improvement" answers`, html });
  return rows.length;
}

async function notifyPending(env, { onlyUser, olderThanMin = 0 } = {}) {
  const cutoff = new Date(Date.now() - olderThanMin * 60000).toISOString();
  const stmt = onlyUser
    ? env.FEEDBACK.prepare("SELECT * FROM answers WHERE rating = 'improve' AND notified = 0 AND user_id = ?").bind(onlyUser)
    : env.FEEDBACK.prepare("SELECT * FROM answers WHERE rating = 'improve' AND notified = 0 AND updated_at <= ?").bind(cutoff);
  const { results } = await stmt.all();
  if (!results.length) return 0;
  await notifyOwner(env, results);
  const ids = results.map((r) => r.user_id);
  await env.FEEDBACK.prepare(`UPDATE answers SET notified = 1 WHERE user_id IN (${ids.map(() => "?").join(",")})`).bind(...ids).run();
  return results.length;
}

// ---------- who gets an email today ----------
async function plan(env) {
  const [subs, signIns, ans, sent, seen, opt] = await Promise.all([
    activeMembers(env),
    lastSignIns(env),
    env.FEEDBACK.prepare("SELECT user_id FROM answers").all(),
    env.FEEDBACK.prepare("SELECT user_id, kind, sent_at FROM emails WHERE test = 0").all(),
    env.FEEDBACK.prepare("SELECT user_id, last_seen FROM seen").all(),
    env.FEEDBACK.prepare("SELECT user_id FROM optout").all(),
  ]);
  const answered = new Set(ans.results.map((r) => r.user_id));
  const optedOut = new Set(opt.results.map((r) => r.user_id));
  const seenAt = new Map(seen.results.map((r) => [r.user_id, Date.parse(r.last_seen) || 0]));
  const log = new Map();
  for (const r of sent.results) {
    const m = log.get(r.user_id) || {};
    const t = Date.parse(r.sent_at) || 0;
    const k = r.kind.startsWith("miss") ? "miss" : r.kind;
    m[k] = Math.max(m[k] || 0, t);
    m.any = Math.max(m.any || 0, t);
    log.set(r.user_id, m);
  }
  const ids = [...subs.keys()];
  const profs = ids.length ? await profiles(env, ids) : new Map();
  const now = Date.now();
  const out = [];
  for (const [uid, s] of subs) {
    if (optedOut.has(uid)) continue;
    const p = profs.get(uid) || {};
    const a = signIns.get(uid) || {};
    const email = p.email || a.email;
    if (!email) continue;
    const m = log.get(uid) || {};
    const days = (now - s.start) / DAY;
    const lastActive = Math.max(seenAt.get(uid) || 0, a.last || 0, s.start);
    const has = answered.has(uid);
    let kind = null;
    if (!has && days >= 3 && days < 7 && !m.day3) kind = "day3";
    else if (!has && m.day3 && !m.day7 && now - m.day3 >= 4 * DAY) kind = "day7";
    else if (now - lastActive >= 14 * DAY && now - (m.miss || 0) >= 30 * DAY && now - (m.any || 0) >= 3 * DAY) kind = "miss";
    if (kind) out.push({ userId: uid, kind, email, name: p.name || "", plan: s.plan, ask: !has, daysAway: Math.floor((now - lastActive) / DAY) });
  }
  return out;
}

async function runDaily(env) {
  const live = (await getSetting(env, "mode", "test")) === "live";
  const list = await plan(env);
  await setSetting(env, "last_plan", JSON.stringify({ at: nowIso(), live, list: list.map(({ email, name, kind, plan: p, daysAway }) => ({ email, name, kind, plan: p, daysAway })) }));
  if (!live) return { live, wouldSend: list.length, sent: 0 };
  const news = list.some((x) => x.kind === "miss") ? await latestArticles() : [];
  let sent = 0;
  const errors = [];
  for (const x of list) {
    try {
      const e = await buildEmail(env, { kind: x.kind, userId: x.userId, name: x.name, ask: x.ask, news });
      await sendMail(env, { to: x.email, subject: e.subject, html: e.html, unsub: e.unsub });
      const kindKey = x.kind === "miss" ? `miss-${nowIso().slice(0, 10)}` : x.kind;
      await env.FEEDBACK.prepare("INSERT OR REPLACE INTO emails (user_id, kind, email, test, sent_at) VALUES (?, ?, ?, 0, ?)").bind(x.userId, kindKey, x.email, nowIso()).run();
      sent++;
    } catch (err) {
      errors.push(`${x.kind}: ${String(err.message || err).slice(0, 120)}`);
    }
  }
  return { live, wouldSend: list.length, sent, errors };
}

// ---------- pages for email links ----------
function page(title, body) {
  return new Response(
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)} · MetsXMFanZone</title>
<style>
body{margin:0;background:#07111d;color:#e8eef7;font:500 16px/1.5 -apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
.wrap{max-width:460px;margin:0 auto;padding:28px 18px}
.brand{display:flex;align-items:center;gap:10px;font:900 22px "Arial Black",Arial,sans-serif;text-decoration:none;color:#fff}
.brand img{width:48px;height:auto}.brand span{color:#ff5910}
.card{margin-top:22px;border-radius:18px;background:#0f2140;border:1px solid #2a4a78;padding:20px}
.eyebrow{font-size:12px;font-weight:800;letter-spacing:2px;color:#ff7a3d;text-transform:uppercase}
h1{margin:4px 0 12px;font:900 28px/1.05 "Arial Black",Arial,sans-serif;text-transform:uppercase}
p{color:#c3d1e6}
textarea{box-sizing:border-box;width:100%;border-radius:12px;border:1px solid #2a4a78;background:#07111d;color:#e8eef7;padding:12px;font-family:inherit;font-size:16px;font-weight:500;resize:vertical}
button,.btn{display:block;width:100%;box-sizing:border-box;min-height:50px;margin-top:12px;border-radius:12px;border:0;background:#ff5910;color:#fff;font-family:inherit;font-size:17px;font-weight:800;cursor:pointer;text-align:center;text-decoration:none;line-height:50px}
.btn.alt{background:#173c6b}
.thanks{border-radius:12px;background:#13305a;padding:16px;text-align:center}
.thanks b{display:block;font:900 24px "Arial Black",Arial,sans-serif;text-transform:uppercase}
.muted{font-size:13px;color:#8fa2bf}
</style></head><body><div class="wrap">
<a class="brand" href="${SITE}/"><img src="${LOGO}" alt="MetsXMFanZone logo"><div>METS<span>XM</span>FANZONE</div></a>
<div class="card">${body}</div></div></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } },
  );
}

const thanksBlock = `<div class="thanks"><b>Thank you! LGM</b><span>Your answer helps us make MetsXMFanZone better.</span></div><a class="btn alt" href="${SITE}/">Go to MetsXMFanZone</a>`;

function answerPage(u, a, k, t) {
  const hidden = `<input type="hidden" name="u" value="${esc(u)}"><input type="hidden" name="a" value="${esc(a)}"><input type="hidden" name="k" value="${esc(k)}"><input type="hidden" name="t" value="${esc(t)}">`;
  // The answer is saved by the page itself (not by just opening the link), so email
  // security scanners that open every link can't record answers.
  const autosave = `<script>fetch(location.pathname,{method:"POST",body:new URLSearchParams({u:${JSON.stringify(u)},a:${JSON.stringify(a)},k:${JSON.stringify(k)},t:${JSON.stringify(t)}})}).catch(function(){});</script>`;
  if (a === "improve") {
    return page(
      "What can we do better?",
      `<div class="eyebrow">How is the service?</div><h1>Needs improvement</h1>
<form method="post">${hidden}<label for="c"><b>Thanks for telling us. What can we do better?</b></label>
<textarea id="c" name="c" rows="5" maxlength="2000" placeholder="Streams, the app, articles, the podcast, anything…" style="margin-top:10px"></textarea>
<button type="submit">Send to Anthony</button></form>${autosave}`,
    );
  }
  return page(
    "Thank you",
    `<div class="eyebrow">How is the service?</div><h1>${esc(RATING_LABEL[a])}</h1>${thanksBlock}
<noscript><form method="post">${hidden}<button type="submit">Confirm my answer</button></form></noscript>${autosave}`,
  );
}

async function handleLinkPost(request, env) {
  const form = await request.formData().catch(() => null);
  if (!form) return page("Something went wrong", "<h1>Something went wrong</h1><p>Please try the link in your email again.</p>");
  const u = String(form.get("u") || ""), a = String(form.get("a") || ""), k = String(form.get("k") || ""), t = String(form.get("t") || "");
  const c = clean(form.get("c"), 2000);
  if (!RATINGS.includes(a) || !(await verify(env, u, t))) return page("Link expired", "<h1>That link didn't work</h1><p>Please sign in to MetsXMFanZone and answer from your home page.</p>");
  const info = await memberInfo(env, u).catch(() => ({ plan: "", email: "", name: "" }));
  const source = SOURCE_LABEL[k] ? k : "day3";
  await saveAnswer(env, { userId: u, email: info.email, name: info.name, plan: info.plan, rating: a, comment: c, source });
  if (a === "improve" && c) await notifyPending(env, { onlyUser: u }).catch(() => 0);
  return page("Thank you", `<div class="eyebrow">How is the service?</div><h1>${esc(RATING_LABEL[a])}</h1>${thanksBlock}`);
}

async function stopEmails(env, u) {
  await env.FEEDBACK.prepare("INSERT OR IGNORE INTO optout (user_id, created_at) VALUES (?, ?)").bind(u, nowIso()).run();
}

// ---------- admin ----------
async function summary(env) {
  const [counts, rows, sent, mode, last] = await Promise.all([
    env.FEEDBACK.prepare("SELECT rating, COUNT(*) AS n FROM answers GROUP BY rating").all(),
    env.FEEDBACK.prepare("SELECT user_id, email, name, plan, rating, comment, source, updated_at FROM answers ORDER BY updated_at DESC LIMIT 300").all(),
    env.FEEDBACK.prepare("SELECT kind, COUNT(*) AS n FROM emails WHERE test = 0 AND sent_at >= ? GROUP BY kind").bind(new Date(Date.now() - 30 * DAY).toISOString()).all(),
    getSetting(env, "mode", "test"),
    getSetting(env, "last_plan", ""),
  ]);
  const c = { love: 0, like: 0, improve: 0 };
  for (const r of counts.results) c[r.rating] = r.n;
  const s = { day3: 0, day7: 0, miss: 0 };
  for (const r of sent.results) s[r.kind.startsWith("miss") ? "miss" : r.kind] += r.n;
  let lastPlan = null;
  try { lastPlan = last ? JSON.parse(last) : null; } catch { lastPlan = null; }
  return { counts: c, answers: rows.results, emails30: s, mode, lastPlan };
}

async function sendTests(env, me) {
  const news = await latestArticles();
  const name = me.name || "Anthony";
  for (const kind of ["day3", "day7", "miss"]) {
    const e = await buildEmail(env, { kind, userId: me.id, name, ask: true, news });
    await sendMail(env, { to: me.email, subject: `[Test] ${e.subject}`, html: e.html });
  }
  return 3;
}

// ---------- router ----------
export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") return new Response(null, { headers: CORS });
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/service-feedback/, "").replace(/\/+$/, "") || "/";
    try {
      if (path === "/") return json({ ok: true, service: "member-feedback" });
      if (!env.FEEDBACK) return json({ error: "Worker is missing its D1 binding named FEEDBACK" }, 500);
      await ensureSchema(env);

      // Email links
      if (path === "/r") {
        if (request.method === "POST") return await handleLinkPost(request, env);
        const u = url.searchParams.get("u") || "", a = url.searchParams.get("a") || "", k = url.searchParams.get("k") || "", t = url.searchParams.get("t") || "";
        if (!RATINGS.includes(a) || !(await verify(env, u, t))) return page("Link expired", "<h1>That link didn't work</h1><p>Please sign in to MetsXMFanZone and answer from your home page.</p>");
        return answerPage(u, a, k, t);
      }
      if (path === "/stop") {
        const form = request.method === "POST" ? await request.formData().catch(() => null) : null;
        const u = url.searchParams.get("u") || String(form?.get("u") || ""), t = url.searchParams.get("t") || String(form?.get("t") || "");
        if (!(await verify(env, u, t))) return page("Link expired", "<h1>That link didn't work</h1><p>Email support@metsxmfanzone.com and we'll take you off.</p>");
        if (request.method === "POST") {
          await stopEmails(env, u);
          return page("Unsubscribed", `<h1>You're off the list</h1><p>You won't get feedback or "we miss you" emails anymore. Your membership isn't affected.</p><a class="btn alt" href="${SITE}/">Go to MetsXMFanZone</a>`);
        }
        return page(
          "Stop these emails",
          `<h1>Stop these emails?</h1><p>You'll stop getting "How is the service?" and "We miss you" emails. Your membership isn't affected.</p>
<form method="post"><input type="hidden" name="u" value="${esc(u)}"><input type="hidden" name="t" value="${esc(t)}"><button type="submit">Unsubscribe</button></form>`,
        );
      }

      // Signed in
      const me = await whoAmI(request);
      if (!me) return json({ error: "Please sign in" }, 401);

      if (path === "/me") {
        ctx.waitUntil(env.FEEDBACK.prepare("INSERT INTO seen (user_id, last_seen) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET last_seen = excluded.last_seen").bind(me.id, nowIso()).run());
        const ans = await env.FEEDBACK.prepare("SELECT rating FROM answers WHERE user_id = ?").bind(me.id).first();
        if (ans) return json({ show: false, answered: true, rating: ans.rating });
        const preview = url.searchParams.get("preview") === "1" && (await isAdmin(env, me));
        if (preview) return json({ show: true, answered: false, rating: null });
        const subs = await activeMembers(env, [me.id]);
        const s = subs.get(me.id);
        const show = !!s && Date.now() - s.start >= 3 * DAY;
        return json({ show, answered: false, rating: null });
      }

      if (path === "/answer" && request.method === "POST") {
        const b = await request.json().catch(() => ({}));
        const rating = String(b.rating || "");
        if (!RATINGS.includes(rating)) return json({ error: "Pick Love it, Like it or Needs improvement" }, 400);
        const info = await memberInfo(env, me.id).catch(() => ({ plan: "", email: me.email, name: me.name }));
        await saveAnswer(env, { userId: me.id, email: info.email || me.email, name: info.name || me.name, plan: info.plan, rating, comment: b.comment, source: "site" });
        let emailed = false;
        if (rating === "improve" && clean(b.comment, 2000)) emailed = (await notifyPending(env, { onlyUser: me.id }).catch(() => 0)) > 0;
        return json({ ok: true, emailed });
      }

      if (path.startsWith("/admin/")) {
        if (!(await isAdmin(env, me))) return json({ error: "Admins only" }, 403);
        if (path === "/admin/summary") return json(await summary(env));
        if (path === "/admin/mode" && request.method === "POST") {
          const b = await request.json().catch(() => ({}));
          await setSetting(env, "mode", b.live ? "live" : "test");
          return json({ ok: true, mode: b.live ? "live" : "test" });
        }
        if (path === "/admin/test" && request.method === "POST") return json({ ok: true, sent: await sendTests(env, me) });
        if (path === "/admin/check" && request.method === "POST") {
          const list = await plan(env);
          await setSetting(env, "last_plan", JSON.stringify({ at: nowIso(), live: (await getSetting(env, "mode", "test")) === "live", list: list.map(({ email, name, kind, plan: p, daysAway }) => ({ email, name, kind, plan: p, daysAway })) }));
          return json(await summary(env));
        }
      }
      return json({ error: "Not found" }, 404);
    } catch (err) {
      return json({ error: String(err.message || err).slice(0, 300) }, 500);
    }
  },

  async scheduled(event, env, ctx) {
    await ensureSchema(env);
    // "Needs improvement" answers with no comment after 30 minutes still reach Anthony.
    ctx.waitUntil(notifyPending(env, { olderThanMin: 30 }).catch(() => 0));
    const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hour12: false }).format(new Date()));
    if (hour !== SEND_HOUR_ET) return;
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
    if ((await getSetting(env, "last_daily", "")) === today) return;
    await setSetting(env, "last_daily", today);
    const res = await runDaily(env);
    await setSetting(env, "last_daily_result", JSON.stringify({ at: nowIso(), ...res }));
  },
};
