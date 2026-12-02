"use client";

import { Button } from "@/components/shared/button";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <p className="eyebrow">Technical difficulties</p>
      <h1 className="mt-4 font-display text-5xl">We dropped the envelope.</h1>
      <p className="mx-auto mt-4 max-w-md text-muted">Something went wrong on our side. Please try again.</p>
      <Button className="mt-8" onClick={reset}>Try again</Button>
    </main>
  );
}
