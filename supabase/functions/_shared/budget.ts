import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

export class BudgetExceeded extends Error {
  constructor() {
    super("SerpApi monthly budget reached");
  }
}

/** Monthly SerpApi search cap (secret SERPAPI_MONTHLY_LIMIT). Defaults to 200, safely under the 250 free plan. */
export function monthlyLimit() {
  const n = Number(Deno.env.get("SERPAPI_MONTHLY_LIMIT") ?? "200");
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 200;
}

/** Reserve one SerpApi search before making it. Throws BudgetExceeded when the month's cap is hit. */
export async function reserveSearch(db: SupabaseClient) {
  const { data, error } = await db.rpc("serpapi_try_consume", { n: 1, monthly_limit: monthlyLimit() });
  if (error) throw new Error(`budget check failed: ${error.message}`);
  if (data !== true) throw new BudgetExceeded();
}
