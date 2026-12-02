import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

type Tone = "gold" | "pink" | "ember" | "neutral" | "success" | "danger";

const tones: Record<Tone, string> = {
  gold: "border-gold/40 bg-gold/10 text-gold-light",
  pink: "border-pink/40 bg-pink/10 text-pink",
  ember: "border-ember/40 bg-ember/10 text-ember",
  neutral: "border-white/15 bg-white/5 text-muted",
  success: "border-success/40 bg-success/10 text-success",
  danger: "border-danger/40 bg-danger/10 text-danger",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium", tones[tone], className)}>
      {children}
    </span>
  );
}
