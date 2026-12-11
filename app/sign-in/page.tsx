import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@/components/ui/Button";
import { SparkleIcon } from "@/components/ui/icons";
import { getSessionUser, safeNext } from "@/lib/auth";
import { signInWithGoogle } from "./actions";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false },
};

const ERRORS: Record<string, string> = {
  link: "That sign-in link has expired or was already used. Please request a new one.",
  google: "Google sign-in didn't work. Please try again or use your email.",
};

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <div className="flex justify-center py-6 md:py-12">
      <section
        aria-labelledby="sign-in-title"
        className="w-full max-w-[480px] rounded-tile border border-cocoa-800/10 bg-white p-7 shadow-tile md:p-10"
      >
        <SparkleIcon size={28} className="text-blush-300" />
        <h1 id="sign-in-title" className="mt-3 font-display text-h2">
          Sign in
        </h1>
        <p className="mt-2 text-body text-cocoa-600">
          Save price alerts and we&apos;ll tell you when your favorites get cheaper. No password needed.
        </p>
        <div className="mt-6">
          <Suspense fallback={<div className="h-40" />}>
            <SignInBody searchParams={searchParams} />
          </Suspense>
        </div>
      </section>
    </div>
  );
}

async function SignInBody({ searchParams }: Pick<PageProps<"/sign-in">, "searchParams">) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : undefined);
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : undefined;

  if (await getSessionUser()) redirect(next);

  const googleEnabled = process.env.AUTH_GOOGLE_ENABLED === "true";

  return (
    <div className="flex flex-col gap-5">
      {error && (
        <p role="alert" className="rounded-control bg-blush-100 px-4 py-3 text-small">
          {error}
        </p>
      )}
      {googleEnabled && (
        <>
          <form action={signInWithGoogle}>
            <input type="hidden" name="next" value={next} />
            <Button type="submit" variant="secondary" fullWidth>
              Continue with Google
            </Button>
          </form>
          <div className="flex items-center gap-3 text-caption text-cocoa-400" aria-hidden>
            <span className="h-px flex-1 bg-cocoa-800/10" />
            or
            <span className="h-px flex-1 bg-cocoa-800/10" />
          </div>
        </>
      )}
      <SignInForm next={next} />
    </div>
  );
}
