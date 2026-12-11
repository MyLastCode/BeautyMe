"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { sendMagicLink, verifyEmailCode, type CodeState, type SignInState } from "./actions";

export function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<SignInState, FormData>(sendMagicLink, { status: "idle" });

  if (state.status === "sent") return <CodeStep email={state.email} next={next} />;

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
        {pending ? "Sending…" : "Email me a sign-in code"}
      </Button>
    </form>
  );
}

function CodeStep({ email, next }: { email: string; next: string }) {
  const [state, action, pending] = useActionState<CodeState, FormData>(verifyEmailCode, { status: "idle" });

  return (
    <div className="flex flex-col gap-4">
      <div role="status" className="rounded-control bg-butter-100 p-5">
        <h2 className="font-display text-h3">Check your inbox</h2>
        <p className="mt-2 text-body text-cocoa-600">
          We sent an email to <strong className="text-cocoa-800">{email}</strong>. Type the code from it below,
          or click the link in it on this device.
        </p>
      </div>
      <form action={action} className="flex flex-col gap-3" noValidate>
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="next" value={next} />
        <label htmlFor="sign-in-code" className="text-small font-semibold">
          Code from the email
        </label>
        <input
          id="sign-in-code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={10}
          required
          autoFocus
          aria-invalid={state.status === "error"}
          aria-describedby={state.status === "error" ? "code-error" : undefined}
          className="h-12 rounded-control border border-cocoa-800/10 bg-white px-4 text-center text-h3 tracking-[0.3em] tabular-nums focus:border-cocoa-500"
        />
        {state.status === "error" && (
          <p id="code-error" role="alert" className="text-small text-cocoa-600">
            {state.message}
          </p>
        )}
        <Button type="submit" fullWidth disabled={pending}>
          {pending ? "Checking…" : "Sign in"}
        </Button>
      </form>
      <p className="text-small text-cocoa-600">
        Can&apos;t find it? Check your spam folder, or{" "}
        <a href={`/sign-in?next=${encodeURIComponent(next)}`} className="font-semibold text-cocoa-500 underline">
          use a different email
        </a>
        .
      </p>
    </div>
  );
}
