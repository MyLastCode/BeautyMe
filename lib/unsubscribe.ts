import "server-only";
import { createPublicClient } from "@/lib/supabase/public";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Turn off alert emails for the profile holding this token. True when a profile matched. */
export async function unsubscribeToken(token: string) {
  if (!UUID_RE.test(token)) return false;
  const { data, error } = await createPublicClient().rpc("unsubscribe_email", { p_token: token });
  if (error) {
    console.error("unsubscribe:", error.message);
    return false;
  }
  return data === true;
}
