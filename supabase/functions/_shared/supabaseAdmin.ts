import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

/** Service-role client. SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the Edge runtime. */
export function supabaseAdmin(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
