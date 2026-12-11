"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { sendMagicLink, verifyEmailCode, type CodeState, type SignInState } from "./actions";

export function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<SignInState, FormData>(sendMagicLink, { status: "idle" });
  const [haveCode, setHaveCode] = useState(false);
  const [typedEmail, setTypedEmail] = useState("");

  if (state.status === "sent") return <CodeStep email={state.email} next={next} />;
  if (haveCode) return <CodeStep email={typedEmail} next={next} askEmail onBack={() => setHaveCode(false)} />;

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
        value={typedEmail}
        onChange={(e) => setTypedEmail(e.target.value)}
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
      <button
        type="button"
        onClick={() => setHaveCode(true)}
        className="self-center text-small font-semibold text-cocoa-500 underline-offset-2 hover:underline"
      >
        I already have a code
      </button>
    </form>
  );
}

function CodeStep({
  email,
  next,
  askEmail = false,
  onBack,
}: {
  email: string;
  next: string;
  askEmail?: boolean;
  onBack?: () => void;
}) {
  const [state, action, pending] = useActionState<CodeState, FormData>(verifyEmailCode, { status: "idle" });

  return (
    <div className="flex flex-col gap-4">
      {askEmail ? (
        <p className="text-body text-cocoa-600">
          Enter your email and the code from your <strong className="text-cocoa-800">most recent</strong> sign-in
          email. Older codes stop working when you request a new one.
        </p>
      ) : (
        <div role="status" className="rounded-control bg-butter-100 p-5">
          <h2 className="font-display text-h3">Check your inbox</h2>
          <p className="mt-2 text-body text-cocoa-600">
            We sent an email to <strong className="text-cocoa-800">{email}</strong>. Type the code from it below,
            or click the link in it on this device.
          </p>
        </div>
      )}
      <form action={action} className="flex flex-col gap-3" noValidate>
        {askEmail ? (
          <>
            <label htmlFor="code-email" className="text-small font-semibold">
              Email
            </label>
            <input
              id="code-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              defaultValue={email}
              className="h-12 rounded-control border border-cocoa-800/10 bg-white px-4 text-body focus:border-cocoa-500"
            />
          </>
        ) : (
          <input type="hidden" name="email" value={email} />
        )}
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
          autoFocus={!askEmail}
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
      {onBack ? (
        <button type="button" onClick={onBack} className="self-start text-small font-semibold text-cocoa-500 underline">
          Back to request a new email
        </button>
      ) : (
        <p className="text-small text-cocoa-600">
          Can&apos;t find it? Check your spam folder, or{" "}
          <a href={`/sign-in?next=${encodeURIComponent(next)}`} className="font-semibold text-cocoa-500 underline">
            use a different email
          </a>
          .
        </p>
      )}
    </div>
  );
}
