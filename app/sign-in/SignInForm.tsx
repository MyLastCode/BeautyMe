"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { sendMagicLink, type SignInState } from "./actions";

export function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<SignInState, FormData>(sendMagicLink, { status: "idle" });

  if (state.status === "sent") {
    return (
      <div role="status" className="rounded-control bg-butter-100 p-5 text-center">
        <h2 className="font-display text-h3">Check your inbox</h2>
        <p className="mt-2 text-body text-cocoa-600">
          We sent a sign-in link to <strong className="text-cocoa-800">{state.email}</strong>. Open it on this
          device to finish signing in.
        </p>
        <p className="mt-3 text-small text-cocoa-600">Can&apos;t find it? Check your spam folder.</p>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <input type="hidden" name="next" value={next} />
      <label htmlFor="sign-in-email" className="text-small font-semibold">
        Email
      </label>
      <input
        id="sign-in-email"
        name="email"
        type="email"
        autoComplete="email"
        required
        placeholder="you@example.com"
        aria-invalid={state.status === "error"}
        aria-describedby={state.status === "error" ? "sign-in-error" : undefined}
        className="h-12 rounded-control border border-cocoa-800/10 bg-white px-4 text-body placeholder:text-cocoa-400 focus:border-cocoa-500"
      />
      {state.status === "error" && (
        <p id="sign-in-error" role="alert" className="text-small text-cocoa-600">
          {state.message}
        </p>
      )}
      <Button type="submit" fullWidth disabled={pending}>
        {pending ? "Sending…" : "Email me a sign-in link"}
      </Button>
    </form>
  );
}
