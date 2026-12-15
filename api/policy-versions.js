// Serves /policy-versions.json: the "last updated" date and a short summary for the Terms of
// Service and Privacy Policy. The policy-notices Cloudflare worker reads it every hour and emails
// members when a date changes. Edit src/data/policy-versions.json whenever a policy changes.
import versions from "../src/data/policy-versions.json";

export const config = { runtime: "edge" };

export default function handler() {
  return new Response(JSON.stringify(versions), {
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" },
  });
}
