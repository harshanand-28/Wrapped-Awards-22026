"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, ListOrdered, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/shared/button";
import { Stage } from "@/components/ceremony/stage";
import { projectPayload, type LiveCursor } from "@/lib/ceremony/live-machine";
import type { CeremonyScript } from "@/lib/ceremony/script";
import { play, unlockAudio, useSoundPreference } from "@/lib/ceremony/sound";
import { cn } from "@/lib/utils/cn";

/**
 * Self-paced browsing of a finished ceremony. Each award opens on its nominees;
 * the viewer opens the envelope themselves. Uses the same stage as the live show.
 */
export function SelfPaced({ script, exitHref, exitLabel, banner }: { script: CeremonyScript; exitHref: string; exitLabel: string; banner?: React.ReactNode }) {
  const total = script.awards.length;
  const [index, setIndex] = useState(0); // 0..total-1 awards, total = finale
  const [revealed, setRevealed] = useState(false);
  const [showList, setShowList] = useState(false);
  const [soundOn, setSoundOn] = useSoundPreference();

  const cursor: LiveCursor = useMemo(() => {
    if (index >= total) return { phase: "finale", awardPosition: total, nomineeStep: 0, paused: false };
    const count = script.awards[index].nominees.length;
    return revealed
      ? { phase: "winner", awardPosition: index, nomineeStep: 0, paused: false }
      : count
        ? { phase: "nominees", awardPosition: index, nomineeStep: count - 1, paused: false }
        : { phase: "award_intro", awardPosition: index, nomineeStep: 0, paused: false };
  }, [index, revealed, total, script.awards]);

  const payload = useMemo(() => projectPayload(script, cursor), [script, cursor]);

  const go = useCallback((i: number) => {
    setIndex(Math.max(0, Math.min(total, i)));
    setRevealed(false);
    setShowList(false);
    if (soundOn) void unlockAudio().then(() => play("whoosh"));
  }, [total, soundOn]);

  const reveal = useCallback(() => {
    setRevealed(true);
    if (soundOn) void unlockAudio().then(() => play("fanfare"));
  }, [soundOn]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        if (index < total && !revealed) reveal();
        else go(index + 1);
      }
      if (e.key === "ArrowLeft") go(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, revealed, total, go, reveal]);

  return (
    <div className="relative min-h-dvh bg-ink">
      <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between gap-3 bg-gradient-to-b from-ink to-transparent px-4 sm:px-6">
        <Link href={exitHref} className="flex items-center gap-1 text-sm text-muted hover:text-snow"><ChevronLeft className="size-4" aria-hidden />{exitLabel}</Link>
        <div className="flex items-center gap-1">
          <button type="button" className="rounded-full p-2.5 text-muted hover:bg-white/5 hover:text-snow" aria-pressed={soundOn} aria-label={soundOn ? "Turn sound off" : "Turn sound on"}
            onClick={() => { const n = !soundOn; setSoundOn(n); if (n) void unlockAudio(); }}>
            {soundOn ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
          </button>
          <button type="button" className="rounded-full p-2.5 text-muted hover:bg-white/5 hover:text-snow" aria-expanded={showList} aria-controls="award-index" aria-label="All awards" onClick={() => setShowList((s) => !s)}>
            <ListOrdered className="size-5" />
          </button>
        </div>
      </header>

      {banner ? <div className="fixed left-1/2 top-16 z-40 w-[min(92vw,40rem)] -translate-x-1/2">{banner}</div> : null}
      {showList ? (
        <nav id="award-index" aria-label="All awards" className="fixed right-4 top-16 z-50 max-h-[70dvh] w-72 overflow-y-auto rounded-2xl border border-gold/20 bg-plum p-2 shadow-2xl">
          <ol>
            {script.awards.map((a, i) => (
              <li key={a.key}><button type="button" onClick={() => go(i)} className={cn("w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-white/5", i === index && "bg-gold/10 text-gold-light")}>{i + 1}. {a.name}</button></li>
            ))}
            <li><button type="button" onClick={() => go(total)} className={cn("w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-white/5", index === total && "bg-gold/10 text-gold-light")}>Finale & group stats</button></li>
          </ol>
        </nav>
      ) : null}

      <main id="main" className="pb-32">
        <Stage payload={payload} />
      </main>

      <nav aria-label="Award navigation" className="fixed inset-x-0 bottom-0 z-40 border-t border-gold/20 bg-plum/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <Button variant="ghost" icon={<ChevronLeft className="size-4" />} onClick={() => go(index - 1)} disabled={index === 0}>Previous</Button>
          <p className="text-xs text-faint">{index < total ? `Award ${index + 1} of ${total}` : "Finale"}</p>
          {index < total && !revealed ? (
            <Button onClick={reveal}>Open the envelope</Button>
          ) : (
            <Button variant={index < total ? "gold" : "ghost"} icon={<ChevronRight className="size-4" />} className="flex-row-reverse" onClick={() => go(index + 1)} disabled={index >= total}>
              {index + 1 < total ? "Next award" : index + 1 === total ? "Finale" : "Next"}
            </Button>
          )}
        </div>
      </nav>
    </div>
  );
}
