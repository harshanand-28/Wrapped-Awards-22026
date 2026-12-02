import { cn } from "@/lib/utils/cn";

/** Decorative spotlights + velvet glow. Pure CSS, aria-hidden, reduced-motion safe. */
export function StageBackdrop({ className, intensity = "normal" }: { className?: string; intensity?: "soft" | "normal" }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <div className="absolute inset-x-0 top-0 h-[70%] bg-[radial-gradient(ellipse_at_top,rgba(51,36,74,0.9),transparent_65%)]" />
      <div
        className={cn(
          "absolute -top-24 left-[18%] h-[130%] w-48 origin-top animate-sweep bg-gradient-to-b from-gold-light/25 via-gold/5 to-transparent blur-2xl",
          intensity === "soft" && "opacity-50",
        )}
      />
      <div
        className={cn(
          "absolute -top-24 right-[18%] h-[130%] w-48 origin-top animate-sweep bg-gradient-to-b from-pink/20 via-pink/5 to-transparent blur-2xl [animation-delay:-4.5s]",
          intensity === "soft" && "opacity-50",
        )}
      />
      <div className="absolute bottom-0 left-1/2 h-64 w-[80%] -translate-x-1/2 rounded-[100%] bg-ember/10 blur-3xl" />
    </div>
  );
}
