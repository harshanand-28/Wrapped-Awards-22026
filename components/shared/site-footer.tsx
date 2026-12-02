import Link from "next/link";
import { LogoMark } from "@/components/shared/logo";

export const INDEPENDENCE_DISCLAIMER =
  "The Wrapped Awards is an independent entertainment project and is not affiliated with, endorsed by or sponsored by Spotify. Spotify is a trademark of Spotify AB, referenced only to identify a supported input source.";

export function SiteFooter() {
  return (
    <footer className="border-t border-white/5 bg-ink">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-3">
            <LogoMark />
            <div>
              <p className="font-display text-lg">The Wrapped Awards</p>
              <p className="text-sm text-faint">Your music defines your year. Your friends decide your fate.</p>
            </div>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
            <Link href="/create" className="hover:text-snow">Create a ceremony</Link>
            <Link href="/join" className="hover:text-snow">Join a ceremony</Link>
            <Link href="/demo" className="hover:text-snow">Demo ceremony</Link>
            <Link href="/privacy" className="hover:text-snow">Privacy</Link>
            <Link href="/terms" className="hover:text-snow">Terms</Link>
          </nav>
        </div>
        <div className="gold-rule my-8 opacity-30" />
        <p className="max-w-3xl text-xs leading-relaxed text-faint">{INDEPENDENCE_DISCLAIMER}</p>
        <p className="mt-3 text-xs text-faint">© 2026 The Wrapped Awards.</p>
      </div>
    </footer>
  );
}
