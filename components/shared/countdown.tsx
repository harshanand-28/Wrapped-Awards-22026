"use client";

import { useNow } from "@/lib/utils/use-now";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

export function Countdown({ to, label }: { to: string; label: string }) {
  const target = Date.parse(to);
  const now = useNow();
  const date = new Date(target);
  if (now !== null && target <= now) return <p className="text-muted">{label}: <time dateTime={to}>{date.toLocaleString()}</time></p>;
  const p = parts(now === null ? 0 : target - now);
  return (
    <div>
      <p className="text-sm text-muted">{label} · <time dateTime={to} suppressHydrationWarning>{now === null ? "" : date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</time></p>
      <div className="mt-3 flex gap-3" role="timer" aria-live="off">
        {(["d", "h", "m", "s"] as const).map((k) => (
          <div key={k} className="min-w-16 rounded-xl border border-gold/20 bg-ink/60 px-3 py-2 text-center">
            <span className="stat-number block text-3xl text-gold-light" suppressHydrationWarning>{now === null ? "–" : String(p[k]).padStart(2, "0")}</span>
            <span className="text-[0.65rem] uppercase tracking-widest text-faint">{{ d: "days", h: "hrs", m: "min", s: "sec" }[k]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
