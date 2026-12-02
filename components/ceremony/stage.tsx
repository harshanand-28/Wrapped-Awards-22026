"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Crown, Pause, Sparkles } from "lucide-react";
import { LogoMark } from "@/components/shared/logo";
import { Trophy } from "@/components/shared/trophy";
import type { LivePayload } from "@/lib/ceremony/live-machine";
import { Confetti } from "./confetti";

const ease = [0.22, 1, 0.36, 1] as const;

function Spotlights({ focus = false }: { focus?: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-full bg-[radial-gradient(ellipse_at_top,rgba(51,36,74,0.95),transparent_70%)]" />
      <motion.div
        className="absolute -top-20 left-[15%] h-[140%] w-56 origin-top bg-gradient-to-b from-gold-light/30 via-gold/5 to-transparent blur-2xl"
        animate={focus ? { rotate: 14, opacity: 0.9 } : { rotate: [-18, 12, -18], opacity: 0.6 }}
        transition={focus ? { duration: 1.2, ease } : { duration: 9, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute -top-20 right-[15%] h-[140%] w-56 origin-top bg-gradient-to-b from-pink/25 via-pink/5 to-transparent blur-2xl"
        animate={focus ? { rotate: -14, opacity: 0.9 } : { rotate: [18, -12, 18], opacity: 0.6 }}
        transition={focus ? { duration: 1.2, ease } : { duration: 9, repeat: Infinity, ease: "easeInOut", delay: 1.5 }}
      />
      <div className="absolute bottom-0 left-1/2 h-48 w-[90%] -translate-x-1/2 rounded-[100%] bg-ember/10 blur-3xl" />
    </div>
  );
}

function Curtain() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-20 flex overflow-hidden">
      {[0, 1].map((side) => (
        <motion.div
          key={side}
          className="h-full w-1/2 bg-[repeating-linear-gradient(90deg,#4a1f3a_0px,#6b2a4f_24px,#3a1630_48px)] shadow-[inset_0_-40px_80px_rgba(0,0,0,0.6)]"
          initial={{ x: 0 }}
          animate={{ x: side === 0 ? "-102%" : "102%" }}
          transition={{ duration: 1.8, delay: 0.3, ease: [0.65, 0, 0.35, 1] }}
        />
      ))}
    </div>
  );
}

function Envelope() {
  return (
    <motion.svg viewBox="0 0 200 140" className="h-auto w-52 drop-shadow-[0_20px_40px_rgba(215,181,109,0.35)] sm:w-64" initial={{ y: 30, opacity: 0, rotate: -4 }} animate={{ y: 0, opacity: 1, rotate: [-4, 3, -2, 0] }} transition={{ duration: 1.4, ease }}>
      <defs>
        <linearGradient id="env-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F2D99A" />
          <stop offset="1" stopColor="#A8853F" />
        </linearGradient>
      </defs>
      <rect x="4" y="20" width="192" height="116" rx="8" fill="url(#env-gold)" />
      <motion.path d="M4 28 L100 92 L196 28 L196 20 L4 20 Z" fill="#E7C97F" stroke="#A8853F" strokeWidth="1.5" style={{ transformOrigin: "100px 20px" }}
        animate={{ rotateX: [0, 0, 180] }} transition={{ duration: 2.6, times: [0, 0.7, 1] }} />
      <circle cx="100" cy="74" r="13" fill="#33244A" stroke="#F2D99A" strokeWidth="2" />
      <path d="M100 66l2.3 4.8 5.2.6-3.9 3.6 1.1 5.2-4.7-2.6-4.7 2.6 1.1-5.2-3.9-3.6 5.2-.6z" fill="#F2D99A" />
    </motion.svg>
  );
}

function Names({ names, className }: { names: string[]; className?: string }) {
  return <span className={className}>{names.join(" & ")}</span>;
}

export function Stage({ payload, onAir = true, waitingCount }: { payload: LivePayload; onAir?: boolean; waitingCount?: number }) {
  const { phase, award } = payload;
  const sceneKey = `${phase}:${award?.index ?? ""}:${payload.nominees?.length ?? ""}`;

  return (
    <div className="relative isolate flex min-h-[calc(100dvh-4rem)] w-full flex-col items-center justify-center overflow-hidden px-4 pb-16 pt-28 text-center sm:px-8 sm:py-24">
      <Spotlights focus={phase === "drumroll" || phase === "winner"} />
      {payload.paused ? (
        <div role="status" className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-ink/85 backdrop-blur-sm">
          <Pause className="size-10 text-gold" aria-hidden />
          <p className="font-display text-4xl">Intermission</p>
          <p className="text-muted">The show will resume shortly.</p>
        </div>
      ) : null}

      <AnimatePresence mode="wait">
        <motion.section
          key={sceneKey}
          aria-live="polite"
          className="relative z-10 flex w-full max-w-4xl flex-col items-center"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -24 }}
          transition={{ duration: 0.6, ease }}
        >
          {phase === "lobby" ? (
            <>
              <LogoMark className="size-20 animate-float" />
              <p className="eyebrow mt-8">{onAir ? "Please take your seats" : "Preview"}</p>
              <h1 className="mt-4 font-display text-4xl leading-tight sm:text-6xl">{payload.ceremony.name}</h1>
              <p className="mt-4 text-muted">The ceremony will begin shortly.</p>
              {waitingCount !== undefined ? <p className="mt-6 text-sm text-faint">{waitingCount} in the audience</p> : null}
            </>
          ) : null}

          {phase === "opening" ? (
            <>
              <Curtain />
              <motion.p initial={{ opacity: 0, letterSpacing: "0.8em" }} animate={{ opacity: 1, letterSpacing: "0.4em" }} transition={{ duration: 1.6, delay: 1.2 }} className="eyebrow">
                Edition {payload.ceremony.edition}
              </motion.p>
              <motion.h1 initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.4, delay: 1.4, ease }}
                className="mt-5 font-display text-5xl leading-none tracking-tight text-gold-foil animate-shimmer sm:text-7xl lg:text-8xl">
                THE WRAPPED AWARDS {payload.ceremony.edition}
              </motion.h1>
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.2, delay: 2.6 }} className="mx-auto mt-8 max-w-2xl text-lg text-muted sm:text-xl">
                {payload.ceremony.welcome}
              </motion.p>
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 3.2 }} className="mt-6 font-display text-2xl italic">{payload.ceremony.name}</motion.p>
            </>
          ) : null}

          {award && phase === "award_intro" ? (
            <>
              <p className="eyebrow">Award {award.index + 1} of {award.total}</p>
              <motion.div initial={{ scale: 0.6, opacity: 0, rotate: -8 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ duration: 1, ease }} className="my-8 animate-float">
                <Trophy className="h-36 w-auto sm:h-44" idPrefix="intro" />
              </motion.div>
              <h1 className="font-display text-4xl leading-tight sm:text-6xl">{award.name}</h1>
              <p className="mx-auto mt-5 max-w-2xl text-lg text-muted">{award.description}</p>
              {award.mode !== "computed" ? <p className="mt-4 text-sm text-faint">{award.mode === "host_selected" ? "Chosen by your host" : "Decided by your votes"} — just for fun.</p> : null}
            </>
          ) : null}

          {award && (phase === "nominees" || phase === "drumroll") ? (
            <>
              <p className="eyebrow">{award.name}</p>
              <h2 className="mt-4 font-display text-3xl sm:text-5xl">{phase === "drumroll" ? "And the winner is…" : "The nominees are"}</h2>
              {phase === "drumroll" ? (
                <div className="mt-10"><Envelope /></div>
              ) : null}
              <ul className={`mt-10 grid w-full gap-4 ${phase === "drumroll" ? "opacity-50 sm:grid-cols-3" : "sm:grid-cols-3"}`}>
                {(payload.nominees ?? []).map((n, i) => (
                  <motion.li key={n.names.join("+")} initial={{ opacity: 0, y: 30, rotateX: -40 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ duration: 0.7, delay: phase === "nominees" && i === (payload.nominees?.length ?? 1) - 1 ? 0.1 : 0, ease }}
                    className="panel px-5 py-6">
                    <Sparkles className="mx-auto size-5 text-pink" aria-hidden />
                    <Names names={n.names} className="mt-3 block font-display text-2xl" />
                    {n.scoreLabel ? <p className="stat-number mt-2 text-energy">{n.scoreLabel}</p> : null}
                  </motion.li>
                ))}
              </ul>
            </>
          ) : null}

          {award && phase === "winner" && payload.winners ? (
            <>
              <Confetti seed={award.index + 7} />
              <p className="eyebrow">{award.name}</p>
              <motion.div initial={{ scale: 0.2, rotate: -30, opacity: 0, y: 40 }} animate={{ scale: 1, rotate: 0, opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 120, damping: 12 }} className="my-6">
                <Trophy className="h-32 w-auto drop-shadow-[0_0_60px_rgba(242,217,154,0.55)] sm:h-44" idPrefix="winner" />
              </motion.div>
              {payload.isTie ? <p className="text-sm uppercase tracking-[0.3em] text-pink">It&apos;s a tie!</p> : null}
              {payload.winners.map((w, i) => (
                <motion.div key={w.names.join("+")} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.5 + i * 0.3, duration: 0.8, ease }} className="mt-2">
                  <h1 className="font-display text-5xl leading-tight text-gold-foil animate-shimmer sm:text-7xl">
                    <Crown className="mr-3 inline size-8 align-baseline text-gold sm:size-10" aria-hidden />
                    <Names names={w.names} />
                  </h1>
                  {w.scoreLabel ? <p className="stat-number mt-3 text-2xl text-energy">{w.scoreLabel}</p> : null}
                  <p className="mx-auto mt-5 max-w-2xl font-display text-xl italic text-muted sm:text-2xl">&ldquo;{w.commentary}&rdquo;</p>
                </motion.div>
              ))}
              {payload.explanation ? <p className="mx-auto mt-8 max-w-2xl text-xs text-faint">{payload.explanation}</p> : null}
            </>
          ) : null}

          {(phase === "finale" || phase === "ended") && payload.finale ? <Finale payload={payload} /> : null}
        </motion.section>
      </AnimatePresence>
    </div>
  );
}

function Finale({ payload }: { payload: LivePayload }) {
  const f = payload.finale!;
  const ended = payload.phase === "ended";
  return (
    <div className="w-full">
      {!ended ? <Confetti seed={99} /> : null}
      <p className="eyebrow">{ended ? "That's a wrap" : "The grand finale"}</p>
      {f.overall ? (
        <>
          <h2 className="mt-4 font-display text-2xl text-muted sm:text-3xl">{f.overall.basis === "musical_legend" ? "Your Musical Legend of the year" : "The most decorated listener"}</h2>
          <motion.h1 initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.2, ease }} className="mt-3 font-display text-5xl text-gold-foil animate-shimmer sm:text-7xl">
            {f.overall.names.join(" & ")}
          </motion.h1>
        </>
      ) : (
        <h1 className="mt-4 font-display text-5xl">What a night.</h1>
      )}
      <div className="mt-12 grid gap-6 text-left md:grid-cols-2">
        {f.leaderboard.length ? (
          <div className="panel p-6">
            <h3 className="font-display text-2xl">Trophy cabinet</h3>
            <ol className="mt-4 space-y-2">
              {f.leaderboard.slice(0, 8).map((r) => (
                <li key={r.name} className="flex items-center justify-between gap-3">
                  <span><span className="stat-number mr-3 text-gold">{1 + f.leaderboard.filter((x) => x.wins > r.wins).length}</span>{r.name}</span>
                  <span className="stat-number text-xl text-gold-light">{r.wins} 🏆</span>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
        <div className="panel p-6">
          <h3 className="font-display text-2xl">The group in numbers</h3>
          <dl className="mt-4 grid grid-cols-2 gap-4">
            <div><dt className="text-xs text-faint">Listeners</dt><dd className="stat-number text-3xl">{f.stats.submitted}</dd></div>
            <div><dt className="text-xs text-faint">Minutes reported</dt><dd className="stat-number text-3xl">{f.stats.totalMinutes.toLocaleString("en-US")}</dd></div>
          </dl>
          {f.stats.mostSharedArtists[0] ? <p className="mt-4 text-sm text-muted">Most shared artist: <span className="text-snow">{f.stats.mostSharedArtists[0].label}</span> ({f.stats.mostSharedArtists[0].count} people)</p> : null}
          {f.stats.mostSharedSongs[0] ? <p className="mt-1 text-sm text-muted">Most shared song: <span className="text-snow">{f.stats.mostSharedSongs[0].label}</span> ({f.stats.mostSharedSongs[0].count} people)</p> : null}
          {f.stats.topPairs[0] ? <p className="mt-1 text-sm text-muted">Most similar taste: <span className="text-snow">{f.stats.topPairs[0].names.join(" & ")}</span> ({f.stats.topPairs[0].similarity}%)</p> : null}
        </div>
      </div>
      <p className="mt-12 font-display text-3xl italic">Thank you for listening.</p>
    </div>
  );
}
