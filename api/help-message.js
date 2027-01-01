// Help Center "Send us a message" form. Emails the visitor's message to the support inbox.
// The Resend key stays on the server. Replies go straight to the visitor.
// Also takes reports on community posts and comments (kind: "report"), from signed-in members only.

const FROM = "MetsXMFanZone Help <noreply@metsxmfanzone.com>";
const SUPPORT_INBOX = "support@metsxmfanzone.com";
const ALLOWED_ORIGINS = ["https://metsxmfanzone.com", "https://www.metsxmfanzone.com"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Public values, same as api/mail-admin.js.
const SUPABASE_URL = "https://rdmrxeplasttewtlfetc.supabase.co";
const ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJkbXJ4ZXBsYXN0dGV3dGxmZXRjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjE3NTIyNjAsImV4cCI6MjA3NzMyODI2MH0.P5msjdR8tgbx-rL2ifeSjqW1jvFzKtPNT4oapJIAkJA";
const UUID = /^[0-9a-f-]{36}$/i;

const sendMail = (apiKey, mail) => fetch("https://api.resend.com/emails", {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
  body: JSON.stringify({ from: FROM, to: [SUPPORT_INBOX], ...mail }),
});

async function sendReport(req, res, body, apiKey) {
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const who = token && (await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: ANON, Authorization: `Bearer ${token}` } }));
  const user = who && who.ok ? await who.json() : null;
  if (!user?.id) return res.status(401).json({ success: false, error: "Please log in to send a report." });
  const clip = (v, n) => String(v ?? "").trim().slice(0, n);
  const target = body.target === "comment" ? "comment" : "post";
  const reason = clip(body.reason, 60), note = clip(body.note, 500), author = clip(body.authorName, 80) || "Member", content = clip(body.content, 1000);
  if (!reason || !UUID.test(body.id) || !UUID.test(body.authorId)) return res.status(400).json({ success: false, error: "Please pick a reason." });
  const link = `https://metsxmfanzone.com/admin/user-management?tab=accounts&id=${body.authorId}`;
  const text = `Reason: ${reason}\n${target === "post" ? "Post" : "Comment"} by: ${author}\nReported by: ${user.email}\n${note ? `Note: ${note}\n` : ""}\n${content || "(no text)"}\n\nOpen the account: ${link}\nSee the community: https://metsxmfanzone.com/community\n${target} id: ${body.id}`;
  const r = await sendMail(apiKey, {
    reply_to: user.email, subject: `Report: ${reason} (${target} by ${author})`.slice(0, 200), text,
    html: `<p style="white-space:pre-wrap">${esc(text).replace(esc(link), `<a href="${esc(link)}">${esc(link)}</a>`)}</p>`,
  });
  if (!r.ok) {
    console.error("report send failed", r.status);
    return res.status(502).json({ success: false, error: "The report didn't send. Please email support@metsxmfanzone.com." });
  }
  return res.status(200).json({ success: true });
}

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.setHeader("Allow", "POST");
    return res.status(204).end();
  }
  if (req.method !== "POST") return res.status(405).json({ success: false, error: "Method not allowed" });

  const origin = req.headers.origin;
  if (origin) {
    let host = "";
    try { host = new URL(origin).hostname; } catch { /* bad origin */ }
    if (!ALLOWED_ORIGINS.includes(origin) && !/^http:\/\/localhost(:\d+)?$/.test(origin) && !/\.vercel\.app$/.test(host)) {
      return res.status(403).json({ success: false, error: "Origin not allowed" });
    }
  }

  const apiKey = process.env.RESEND_API_KEY || process.env.RESEND_API_KEY_1;
  if (!apiKey) return res.status(500).json({ success: false, error: "Messaging is not available right now." });

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    if (body.kind === "report") return await sendReport(req, res, body, apiKey);
    if (body.website) return res.status(200).json({ success: true }); // honeypot: bots fill this in

    const name = String(body.name ?? "").trim().slice(0, 100);
    const email = String(body.email ?? "").trim().toLowerCase();
    const message = String(body.message ?? "").trim();
    if (!EMAIL_RE.test(email) || email.length > 254) {
      return res.status(400).json({ success: false, error: "Please enter a valid email so we can reply." });
    }
    if (message.length < 5) return res.status(400).json({ success: false, error: "Please describe your issue." });
    if (message.length > 3000) return res.status(400).json({ success: false, error: "Message is too long (3000 characters max)." });

    const page = String(body.page ?? "").slice(0, 200);
    const html = `<p><strong>From:</strong> ${esc(name || "(no name)")} &lt;${esc(email)}&gt;</p>
<p><strong>Sent from:</strong> ${esc(page || "Help Center")}</p>
<hr><p style="white-space:pre-wrap">${esc(message)}</p>`;

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        from: FROM,
        to: [SUPPORT_INBOX],
        reply_to: email,
        subject: `Help Center message from ${name || email}`.slice(0, 200),
        html,
        text: `From: ${name || "(no name)"} <${email}>\nSent from: ${page || "Help Center"}\n\n${message}`,
      }),
    });
    if (!response.ok) {
      console.error("help-message send failed", response.status);
      return res.status(502).json({ success: false, error: "Could not send right now. Please email support@metsxmfanzone.com." });
    }
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("help-message error", error instanceof Error ? error.message : "unknown");
    return res.status(500).json({ success: false, error: "Could not send right now. Please email support@metsxmfanzone.com." });
  }
}
