// Looks for accounts that act like bots. It never removes anyone: each match goes to Members > To fix,
// and a person decides. Pure functions only, so they can be tested without a browser.

const THROWAWAY = ["mailinator.com", "guerrillamail.com", "sharklasers.com", "grr.la", "10minutemail.com", "temp-mail.org", "tempmail.com", "tempmail.dev", "yopmail.com", "trashmail.com", "getnada.com", "maildrop.cc", "dispostable.com", "throwawaymail.com", "moakt.com", "tempr.email", "emailondeck.com", "fakeinbox.com", "mohmal.com", "mail.tm", "ghostmail.dev", "minuteinbox.com", "mintemail.com", "burnermail.io", "spam4.me"];
export const isThrowawayEmail = (email: string) => {
  const d = email.trim().toLowerCase().split("@")[1] || "";
  return THROWAWAY.some((t) => d === t || d.endsWith(`.${t}`));
};

export interface BotAccount { id: string; name: string; email: string; joined: string; paying: boolean; staff: boolean }
export interface BotPost { user_id: string; content: string | null; created_at: string }

const MIN = 60_000;
const at = (v: string) => new Date(v).getTime();

/** Account id -> plain reasons. Only accounts with enough against them are returned. */
export function findBots(accounts: BotAccount[], posts: BotPost[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const joined = accounts.filter((a) => a.joined && !a.staff).sort((a, b) => at(a.joined) - at(b.joined));
  for (const a of accounts) {
    if (a.staff) continue;
    const why: string[] = [];
    let score = 0;
    const add = (n: number, text: string) => { score += n; why.push(text); };

    // How they post. This counts for paying members too.
    const mine = posts.filter((p) => p.user_id === a.id).sort((x, y) => at(x.created_at) - at(y.created_at));
    if (mine.some((p, i) => mine[i + 4] && at(mine[i + 4].created_at) - at(p.created_at) <= 2 * MIN)) add(2, "posted 5 or more times within 2 minutes");
    const same = new Map<string, number>();
    for (const p of mine) { const t = (p.content || "").trim().toLowerCase(); if (t.length > 15) same.set(t, (same.get(t) || 0) + 1); }
    if ([...same.values()].some((n) => n >= 3)) add(2, "posted the same message 3 or more times");

    // How they signed up. Someone who pays is not flagged for these.
    if (!a.paying) {
      if (/https?:|www\.|\.(com|net|ru|xyz|top|info)\b/i.test(a.name)) add(2, "has a web link for a name");
      if (isThrowawayEmail(a.email)) add(2, "uses a throwaway email");
      const near = joined.filter((b) => a.joined && Math.abs(at(b.joined) - at(a.joined)) <= 10 * MIN).length;
      if (near >= 3) add(2, `signed up within minutes of ${near - 1} other accounts`);
      const user = a.email.split("@")[0].toLowerCase();
      if (user.replace(/\D/g, "").length >= 6) add(1, "has a long string of numbers in the email");
      if (/[bcdfghjklmnpqrstvwxz]{6,}/.test(user)) add(1, "has random letters in the email");
      const name = a.name.trim().toLowerCase();
      if (name.includes(" ") && accounts.some((b) => b.id !== a.id && b.name.trim().toLowerCase() === name)) add(1, "has the same name as another account");
    }
    if (score >= 2) out.set(a.id, why);
  }
  return out;
}
