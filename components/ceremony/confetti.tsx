"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useMemo } from "react";

const COLORS = ["#D7B56D", "#F2D99A", "#E85D9E", "#FF8A4C", "#FFFFFF", "#33244A"];

/** Deterministic pseudo-random layout for a given seed (pure). */
function makePieces(seed: number) {
  let state = seed * 9301 + 49297;
  const rnd = () => {
    state = (state * 9301 + 49297) % 233280;
    return state / 233280;
  };
  return Array.from({ length: 60 }, (_, i) => ({
    i,
    x: (rnd() - 0.5) * 120,
    y: 60 + rnd() * 50,
    r: rnd() * 720 - 360,
    d: 2.2 + rnd() * 1.8,
    delay: rnd() * 0.4,
    w: 6 + rnd() * 6,
    color: COLORS[i % COLORS.length],
    round: rnd() > 0.6,
  }));
}

/** Lightweight DOM confetti burst (60 pieces). Skipped entirely for reduced motion. */
export function Confetti({ seed = 1 }: { seed?: number }) {
  const reduce = useReducedMotion();
  const pieces = useMemo(() => makePieces(seed), [seed]);
  if (reduce) return null;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {pieces.map((p) => (
        <motion.span
          key={p.i}
          className="absolute left-1/2 top-[35%]"
          style={{ width: p.w, height: p.round ? p.w : p.w * 0.45, background: p.color, borderRadius: p.round ? 999 : 2 }}
          initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
          animate={{ x: `${p.x}vw`, y: `${p.y}vh`, rotate: p.r, opacity: [1, 1, 0] }}
          transition={{ duration: p.d, delay: p.delay, ease: [0.1, 0.6, 0.3, 1] }}
        />
      ))}
    </div>
  );
}
