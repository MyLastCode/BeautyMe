"use server";

import { redirect } from "next/navigation";
import { unsubscribeToken } from "@/lib/unsubscribe";

export async function unsubscribe(formData: FormData) {
  const ok = await unsubscribeToken(String(formData.get("token") ?? ""));
  redirect(`/unsubscribe?done=${ok ? "1" : "0"}`);
}
