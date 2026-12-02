import { LogoMark } from "@/components/shared/logo";
import { Trophy } from "@/components/shared/trophy";
import { cn } from "@/lib/utils/cn";

export type AwardCardProps = {
  awardName: string;
  winnerName: string;
  commentary: string;
  ceremonyName: string;
  edition?: number;
  stat?: string;
  example?: boolean;
  className?: string;
  tone?: "gold" | "energy";
};

/** Portrait (4:5) award card. Original artwork only. */
export function AwardCard({ awardName, winnerName, commentary, ceremonyName, edition = 2026, stat, example, className, tone = "gold" }: AwardCardProps) {
  return (
    <article
      className={cn(
        "relative isolate flex aspect-[4/5] w-full flex-col rounded-[1.5rem] border p-6 text-center shadow-2xl",
        tone === "gold" ? "border-gold/50 bg-[radial-gradient(ellipse_at_top,#33244A_0%,#1E1927_55%,#111014_100%)]" : "border-pink/40 bg-[radial-gradient(ellipse_at_top,#E85D9E55_0%,#33244A_45%,#111014_100%)]",
        className,
      )}
      aria-label={`${awardName}: ${winnerName}`}
    >
      {/* Decorations are clipped separately so the card itself can grow with long names. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[1.5rem]">
        <div className="absolute inset-2 rounded-[1.15rem] border border-gold/20" />
        <div className="absolute -top-10 left-1/2 h-56 w-40 -translate-x-1/2 bg-gradient-to-b from-gold-light/30 to-transparent blur-2xl" />
      </div>
      <header className="relative flex items-center justify-center gap-2">
        <LogoMark className="size-6" />
        <span className="text-[0.6rem] font-semibold tracking-[0.35em] text-gold">THE WRAPPED AWARDS · {edition}</span>
      </header>
      <div className="relative mt-4 flex flex-1 flex-col items-center justify-center">
        <Trophy className="h-24 w-auto drop-shadow-[0_8px_24px_rgba(215,181,109,0.45)] sm:h-28" idPrefix={`card-${awardName.length}`} />
        <p className="mt-4 text-[0.65rem] font-semibold uppercase tracking-[0.3em] text-gold-light">{awardName}</p>
        <p className="mt-2 font-display text-3xl leading-tight text-snow sm:text-4xl">{winnerName}</p>
        {stat ? <p className="stat-number mt-2 text-lg text-energy">{stat}</p> : null}
        <p className="mt-3 line-clamp-4 text-sm italic leading-relaxed text-muted">&ldquo;{commentary}&rdquo;</p>
      </div>
      <footer className="relative mt-4 flex items-center justify-center gap-2 border-t border-gold/20 pt-3 text-[0.65rem] tracking-widest text-faint">
        <span>{ceremonyName.toUpperCase()}</span>
        {example ? <span className="rounded-full border border-white/20 px-2 py-0.5 text-[0.55rem] uppercase">Example</span> : null}
      </footer>
    </article>
  );
}
