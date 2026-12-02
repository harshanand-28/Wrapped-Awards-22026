import { ButtonLink } from "@/components/shared/button";
import { StageBackdrop } from "@/components/shared/stage-backdrop";

export default function NotFound() {
  return (
    <main id="main" className="relative flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <StageBackdrop intensity="soft" />
      <div className="relative">
        <p className="eyebrow">Error 404</p>
        <h1 className="mt-4 font-display text-5xl sm:text-6xl">This envelope is empty.</h1>
        <p className="mx-auto mt-4 max-w-md text-muted">The page doesn&apos;t exist — or it belongs to a ceremony you haven&apos;t been invited to.</p>
        <ButtonLink href="/" className="mt-8">Back to the red carpet</ButtonLink>
      </div>
    </main>
  );
}
