import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

/** Compare a request header against a secret kept in Supabase Vault. */
export async function hasSecret(db: SupabaseClient, req: Request, header: string, vaultName: string) {
  const candidate = req.headers.get(header);
  if (!candidate || candidate.length < 32) return false;
  const { data, error } = await db.rpc("check_app_secret", { secret_name: vaultName, candidate });
  if (error) {
    console.error("secret check failed:", error.message);
    return false;
  }
  return data === true;
}
