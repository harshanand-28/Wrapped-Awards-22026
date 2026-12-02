import Link from "next/link";
import { Logo } from "@/components/shared/logo";
import { ButtonLink } from "@/components/shared/button";
import { getSessionUser } from "@/lib/auth/session";

export async function SiteHeader({ variant = "marketing" }: { variant?: "marketing" | "app" }) {
  const user = await getSessionUser();
  const signedIn = Boolean(user);

  return (
    <header className="sticky top-0 z-50 border-b border-white/5 bg-ink/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />
        <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-2">
          {variant === "marketing" ? (
            <div className="hidden items-center gap-1 md:flex">
              <Link href="/#how-it-works" className="rounded-full px-3 py-2 text-sm text-muted hover:text-snow">How it works</Link>
              <Link href="/#awards" className="rounded-full px-3 py-2 text-sm text-muted hover:text-snow">Awards</Link>
              <Link href="/#faq" className="rounded-full px-3 py-2 text-sm text-muted hover:text-snow">FAQ</Link>
            </div>
          ) : null}
          {signedIn ? (
            <ButtonLink href="/dashboard" variant="outline" size="sm">My ceremonies</ButtonLink>
          ) : (
            <>
              <Link href="/login" className="whitespace-nowrap rounded-full px-3 py-2 text-sm text-muted hover:text-snow">Sign in</Link>
              <span className="hidden sm:block">
                <ButtonLink href="/register" size="sm">Get started</ButtonLink>
              </span>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
