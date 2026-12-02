import Link from "next/link";
import { cn } from "@/lib/utils/cn";

/** Original mark: a vinyl record crowned with a five-point star. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("size-9", className)} aria-hidden>
      <defs>
        <linearGradient id="wa-logo-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F2D99A" />
          <stop offset="0.5" stopColor="#D7B56D" />
          <stop offset="1" stopColor="#A8853F" />
        </linearGradient>
        <linearGradient id="wa-logo-energy" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#33244A" />
          <stop offset="0.6" stopColor="#E85D9E" />
          <stop offset="1" stopColor="#FF8A4C" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="22" fill="#1E1927" stroke="url(#wa-logo-gold)" strokeWidth="1.5" />
      <circle cx="24" cy="24" r="17" fill="none" stroke="url(#wa-logo-energy)" strokeWidth="1" opacity="0.8" />
      <circle cx="24" cy="24" r="12.5" fill="none" stroke="#33244A" strokeWidth="1" />
      <path
        d="M24 13.5l2.9 6.2 6.7.7-5 4.6 1.4 6.6L24 28.3l-6 3.3 1.4-6.6-5-4.6 6.7-.7z"
        fill="url(#wa-logo-gold)"
      />
    </svg>
  );
}

export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5", className)}>
      <LogoMark className="transition-transform duration-500 group-hover:rotate-[20deg]" />
      <span className="flex flex-col leading-none">
        <span className="whitespace-nowrap font-display text-[0.8rem] font-semibold tracking-[0.1em] text-snow sm:text-[0.95rem] sm:tracking-[0.12em]">THE WRAPPED AWARDS</span>
        <span className="mt-1 text-[0.62rem] font-semibold tracking-[0.42em] text-gold">EDITION 2026</span>
      </span>
      <span className="sr-only">— home</span>
    </Link>
  );
}
