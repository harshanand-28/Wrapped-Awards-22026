"use client";

import { useSyncExternalStore } from "react";

/**
 * Original ceremony sound design, synthesised with the Web Audio API.
 * No audio files, no samples, no licensed music.
 * Sound is ON by default unless the viewer turns it off. Browsers only allow
 * audio after the viewer has interacted with the page, so playback starts on
 * the first click/tap/keypress (a click that navigated here already counts).
 */

export type Cue = "whoosh" | "chime" | "drumroll" | "fanfare" | "sparkle" | "curtain";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

function audio() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  return ctx;
}

/** Call from a click handler to satisfy autoplay policies. */
export async function unlockAudio() {
  const c = audio();
  if (c && c.state === "suspended") await c.resume();
}

function noiseBuffer(c: AudioContext, seconds: number) {
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * seconds), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function tone(c: AudioContext, opts: { freq: number; start: number; dur: number; type?: OscillatorType; gain?: number; attack?: number; filter?: number }) {
  const osc = c.createOscillator();
  const g = c.createGain();
  const f = c.createBiquadFilter();
  osc.type = opts.type ?? "sine";
  osc.frequency.value = opts.freq;
  f.type = "lowpass";
  f.frequency.value = opts.filter ?? 8000;
  const peak = opts.gain ?? 0.2;
  const a = opts.attack ?? 0.02;
  g.gain.setValueAtTime(0.0001, opts.start);
  g.gain.exponentialRampToValueAtTime(peak, opts.start + a);
  g.gain.exponentialRampToValueAtTime(0.0001, opts.start + opts.dur);
  osc.connect(f).connect(g).connect(master!);
  osc.start(opts.start);
  osc.stop(opts.start + opts.dur + 0.05);
}

function noise(c: AudioContext, opts: { start: number; dur: number; gain: number; type: BiquadFilterType; freq: number; freqEnd?: number; q?: number }) {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, opts.dur + 0.1);
  const f = c.createBiquadFilter();
  f.type = opts.type;
  f.Q.value = opts.q ?? 1;
  f.frequency.setValueAtTime(opts.freq, opts.start);
  if (opts.freqEnd) f.frequency.exponentialRampToValueAtTime(opts.freqEnd, opts.start + opts.dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, opts.start);
  g.gain.exponentialRampToValueAtTime(opts.gain, opts.start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, opts.start + opts.dur);
  src.connect(f).connect(g).connect(master!);
  src.start(opts.start);
  src.stop(opts.start + opts.dur + 0.1);
}

export function play(cue: Cue) {
  const c = audio();
  if (!c || c.state !== "running" || !master) return;
  const t = c.currentTime + 0.02;
  switch (cue) {
    case "whoosh":
      noise(c, { start: t, dur: 0.7, gain: 0.25, type: "bandpass", freq: 300, freqEnd: 3000, q: 0.8 });
      break;
    case "curtain":
      noise(c, { start: t, dur: 1.6, gain: 0.18, type: "lowpass", freq: 600, freqEnd: 2400 });
      [261.63, 329.63, 392.0, 523.25].forEach((f, i) => tone(c, { freq: f, start: t + 0.5 + i * 0.12, dur: 1.4, type: "triangle", gain: 0.08 }));
      break;
    case "chime":
      [880, 1318.5].forEach((f, i) => tone(c, { freq: f, start: t + i * 0.09, dur: 0.9, gain: 0.12 }));
      break;
    case "sparkle":
      for (let i = 0; i < 8; i++) tone(c, { freq: 1500 + ((i * 397) % 1700), start: t + i * 0.06, dur: 0.35, gain: 0.05 });
      break;
    case "drumroll": {
      // Snare-like hits that accelerate and swell, ending on a cymbal-ish crash.
      let at = t;
      for (let i = 0; i < 48; i++) {
        const gap = 0.09 - (i / 48) * 0.055;
        noise(c, { start: at, dur: 0.08, gain: 0.08 + (i / 48) * 0.22, type: "highpass", freq: 1800 });
        at += gap;
      }
      noise(c, { start: at, dur: 1.4, gain: 0.25, type: "highpass", freq: 5000 });
      break;
    }
    case "fanfare": {
      // Brass-like sawtooth chords (C major → F → G → C), original motif.
      const chords = [[261.63, 329.63, 392.0], [349.23, 440.0, 523.25], [392.0, 493.88, 587.33], [523.25, 659.25, 783.99]];
      const times = [0, 0.18, 0.36, 0.62];
      chords.forEach((ch, i) => ch.forEach((f) => tone(c, { freq: f, start: t + times[i], dur: i === 3 ? 1.8 : 0.32, type: "sawtooth", gain: 0.06, attack: 0.04, filter: 2400 })));
      play("sparkle");
      break;
    }
  }
}

const KEY = "wa:sound";
/** Defaults to on; only an explicit "off" from this viewer disables sound. */
export function getSoundPreference(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

/** Whether the browser will currently let us play audio. */
export function audioReady(): boolean {
  return ctx?.state === "running";
}
export function setSoundPreference(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    /* private mode etc. — preference just isn't remembered */
  }
  window.dispatchEvent(new Event(EVENT));
}

const EVENT = "wa:sound-change";
function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** The viewer's sound preference (on by default), shared across components. */
export function useSoundPreference(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(subscribe, getSoundPreference, () => true);
  return [on, setSoundPreference];
}
