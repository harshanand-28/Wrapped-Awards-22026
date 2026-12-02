"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { ArrowRight, Ticket } from "lucide-react";
import { ButtonLink } from "@/components/shared/button";
import { StageBackdrop } from "@/components/shared/stage-backdrop";
import { AwardCard } from "@/components/awards/award-card";

const EXAMPLES = [
  { awardName: "Repeat Button Champion", winnerName: "Your best friend", stat: "412 plays", commentary: "Their commitment to one song deserves its own recording contract." },
  { awardName: "The Old Soul Award", winnerName: "That one friend", stat: "60% pre-2000", commentary: "While everyone else was exploring the future, this person was busy visiting the past." },
  { awardName: "Most Compatible Duo", winnerName: "You & your roommate", stat: "58% similarity", commentary: "Separate headphones are clearly optional." },
];

export function Hero() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % EXAMPLES.length), 4200);
    return () => clearInterval(id);
  }, []);

  return (
    <section className="relative isolate overflow-hidden">
      <StageBackdrop />
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-12 sm:px-6 md:grid-cols-[1.15fr_0.85fr] md:pb-28 md:pt-20">
        <div>
          <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="eyebrow">
            The Wrapped Awards · Edition 2026
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.1 }}
            className="mt-5 font-display text-5xl leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl"
          >
            Your music defines your year.{" "}
            <span className="text-gold-foil animate-shimmer italic">Your friends decide your fate.</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.35 }} className="mt-6 max-w-xl text-lg text-muted">
            Turn everyone&apos;s year in music into a red-carpet awards night. Friends submit their Wrapped, the app calculates the nominees,
            and you host a live ceremony — envelopes, spotlights, trophies and all.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.5 }} className="mt-9 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/create" size="lg" icon={<ArrowRight className="size-5" />} className="flex-row-reverse">Create your ceremony</ButtonLink>
            <ButtonLink href="/join" size="lg" variant="outline" icon={<Ticket className="size-5" />}>Join a ceremony</ButtonLink>
          </motion.div>
          <p className="mt-5 text-sm text-faint">Free · 2–20 friends · Guests join without an account</p>
        </div>

        <div className="relative mx-auto w-full max-w-[19rem] sm:max-w-xs">
          <div aria-hidden className="absolute inset-0 -rotate-6 translate-x-4 rounded-[1.5rem] border border-pink/30 bg-energy/20" />
          <div aria-hidden className="absolute inset-0 rotate-3 -translate-x-3 rounded-[1.5rem] border border-gold/20 bg-velvet/60" />
          <AnimatePresence mode="wait">
            <motion.div
              key={i}
              initial={{ opacity: 0, rotateY: -25, y: 12 }}
              animate={{ opacity: 1, rotateY: 0, y: 0 }}
              exit={{ opacity: 0, rotateY: 25, y: -12 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="relative"
            >
              <AwardCard {...EXAMPLES[i]} ceremonyName="Your ceremony" example />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
