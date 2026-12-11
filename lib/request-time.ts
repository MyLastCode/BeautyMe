import "server-only";
import { connection } from "next/server";

/**
 * Current time for a request-time render (e.g. "checked 3 hours ago").
 * `connection()` marks the caller as dynamic, so this never gets baked into
 * a prerendered shell.
 */
export async function requestTime() {
  await connection();
  return Date.now();
}
