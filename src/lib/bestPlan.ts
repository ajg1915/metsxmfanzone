// A member can have several subscription rows (old, cancelled and current ones).
// Access must follow the best plan that is active now, never just the newest row.
export type PlanRow = { plan_type: string | null; status: string | null; end_date: string | null };

const RANK: Record<string, number> = { annual: 4, premium: 3, weekly: 2, trial: 1 };

export const isPlanRowActive = (row: PlanRow, now = new Date()) => {
  const end = row.end_date ? new Date(row.end_date) : null;
  // Cancelled members keep access until the period they paid for ends.
  return row.status === "active" || (row.status === "cancelled" && !!end && end > now);
};

/** Best active row; with none active, the first (newest) row so its status can still be shown. Pass rows newest first. */
export function bestPlanRow<T extends PlanRow>(rows: T[] | null | undefined): T | undefined {
  const all = rows || [];
  const active = all.filter((r) => isPlanRowActive(r));
  if (!active.length) return all[0];
  const rank = (r: T) => RANK[r.plan_type || ""] || 0;
  const end = (r: T) => (r.end_date ? new Date(r.end_date).getTime() : Infinity);
  // Same plan twice: the one that runs longest.
  return active.reduce((best, r) => (rank(r) > rank(best) || (rank(r) === rank(best) && end(r) > end(best)) ? r : best));
}
