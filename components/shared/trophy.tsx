import { cn } from "@/lib/utils/cn";

/** Original trophy illustration (pure SVG, scalable, no external assets). */
export function Trophy({ className, idPrefix = "trophy" }: { className?: string; idPrefix?: string }) {
  const g = `${idPrefix}-gold`;
  const s = `${idPrefix}-shine`;
  return (
    <svg viewBox="0 0 120 160" className={cn("h-40 w-auto", className)} role="img" aria-label="Golden trophy">
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#A8853F" />
          <stop offset="0.3" stopColor="#F2D99A" />
          <stop offset="0.5" stopColor="#D7B56D" />
          <stop offset="0.7" stopColor="#FFF3CF" />
          <stop offset="1" stopColor="#A8853F" />
        </linearGradient>
        <radialGradient id={s} cx="0.35" cy="0.25" r="0.6">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.55" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* handles */}
      <path d="M28 26c-18 0-22 30 4 40" fill="none" stroke={`url(#${g})`} strokeWidth="6" strokeLinecap="round" />
      <path d="M92 26c18 0 22 30-4 40" fill="none" stroke={`url(#${g})`} strokeWidth="6" strokeLinecap="round" />
      {/* cup */}
      <path d="M26 14h68v22c0 24-15 40-34 40S26 60 26 36z" fill={`url(#${g})`} />
      <path d="M26 14h68v22c0 24-15 40-34 40S26 60 26 36z" fill={`url(#${s})`} />
      <rect x="24" y="10" width="72" height="8" rx="4" fill={`url(#${g})`} />
      {/* star emblem */}
      <path d="M60 28l4.1 8.4 9.2 1.3-6.7 6.5 1.6 9.2L60 49l-8.2 4.4 1.6-9.2-6.7-6.5 9.2-1.3z" fill="#1E1927" opacity="0.85" />
      {/* stem and base */}
      <path d="M53 76h14l-2 22h-10z" fill={`url(#${g})`} />
      <rect x="44" y="98" width="32" height="8" rx="3" fill={`url(#${g})`} />
      <path d="M34 108h52l6 30H28z" fill="#33244A" stroke={`url(#${g})`} strokeWidth="2" />
      <rect x="44" y="118" width="32" height="10" rx="2" fill={`url(#${g})`} opacity="0.85" />
      <rect x="24" y="138" width="72" height="10" rx="3" fill={`url(#${g})`} />
    </svg>
  );
}
