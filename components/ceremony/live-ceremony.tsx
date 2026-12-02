"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronRight, Expand, Pause, Play, Power, Redo2, SkipForward, Volume2, VolumeX, Wifi, WifiOff, X } from "lucide-react";
import { Button } from "@/components/shared/button";
import { LogoMark } from "@/components/shared/logo";
import { getBrowserSupabase } from "@/lib/supabase/client";
import type { LiveAction, LivePayload } from "@/lib/ceremony/live-machine";
import { audioReady, play, unlockAudio, useSoundPreference, type Cue } from "@/lib/ceremony/sound";
import { Stage } from "./stage";

export type ClientLiveView = { payload: LivePayload; version: number };

const CUES: Partial<Record<LivePayload["phase"], Cue>> = {
  opening: "curtain",
  award_intro: "whoosh",
  nominees: "chime",
  drumroll: "drumroll",
  winner: "fanfare",
  finale: "fanfare",
};

/**
 * Polling safety net. Realtime normally delivers within ~100-350 ms; if the
 * socket isn't connected (e.g. networks that block WebSockets) we poll quickly.
 */
const POLL_CONNECTED_MS = 20_000;
const POLL_DISCONNECTED_MS = 3_000;

export function LiveCeremony({ ceremonyId, slug, initial, isHost, exitHref }: { ceremonyId: string; slug: string; initial: ClientLiveView; isHost: boolean; exitHref: string }) {
  const [view, setView] = useState(initial);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string>();
  const [sending, setSending] = useState(false);
  const [soundOn, setSoundOn] = useSoundPreference();
  const [needsTap, setNeedsTap] = useState(false);
  const versionRef = useRef(initial.version);
  const lastCue = useRef<string>("");
  const endDialog = useRef<HTMLDialogElement>(null);

  const accept = useCallback((next: ClientLiveView) => {
    // Never move backwards: ignore stale responses that arrive out of order.
    if (next.version < versionRef.current) return;
    versionRef.current = next.version;
    setView(next);
  }, []);

  const refetch = useCallback(async () => {
    try {
      const res = await fetch(`/api/ceremonies/${ceremonyId}/live`, { cache: "no-store" });
      if (res.ok) accept(await res.json());
    } catch {
      /* offline — the next signal or poll will recover */
    }
  }, [ceremonyId, accept]);

  // Realtime: a change to the authoritative row is a signal to refetch.
  useEffect(() => {
    const supabase = getBrowserSupabase();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    (async () => {
      // Authenticate the socket as this user BEFORE subscribing, otherwise RLS
      // (which grants nothing to the anonymous role) filters every event out.
      const { data } = await supabase.auth.getSession();
      if (data.session) await supabase.realtime.setAuth(data.session.access_token);
      if (cancelled) return;
      channel = supabase
        .channel(`live:${ceremonyId}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "ceremony_live_state", filter: `ceremony_id=eq.${ceremonyId}` }, () => void refetch())
        .subscribe((status) => {
          const ok = status === "SUBSCRIBED";
          setConnected(ok);
          if (ok) void refetch(); // (re)connected: recover anything missed
        });
    })();

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) void supabase.realtime.setAuth(session.access_token);
    });
    const onVisible = () => document.visibilityState === "visible" && void refetch();
    window.addEventListener("online", refetch);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      authListener.subscription.unsubscribe();
      window.removeEventListener("online", refetch);
      document.removeEventListener("visibilitychange", onVisible);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [ceremonyId, refetch]);

  useEffect(() => {
    const poll = setInterval(refetch, connected ? POLL_CONNECTED_MS : POLL_DISCONNECTED_MS);
    return () => clearInterval(poll);
  }, [connected, refetch]);

  // Sound: on by default; unlock on the first interaction if the browser requires it.
  useEffect(() => {
    if (!soundOn) return;
    void unlockAudio().then(() => setNeedsTap(!audioReady()));
    const unlock = () => {
      void unlockAudio().then(() => setNeedsTap(!audioReady()));
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [soundOn]);

  useEffect(() => {
    const { phase, award, nominees, paused } = view.payload;
    const key = `${phase}:${award?.index}:${nominees?.length}`;
    if (key === lastCue.current) return;
    lastCue.current = key;
    const cue = CUES[phase];
    if (soundOn && cue && !paused) play(cue);
  }, [view.payload, soundOn]);

  const send = useCallback(
    async (action: LiveAction) => {
      if (sending) return;
      setSending(true);
      setError(undefined);
      try {
        const res = await fetch(`/api/ceremonies/${ceremonyId}/live`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action, version: versionRef.current }),
          // Never leave the host's controls stuck on a hung request.
          signal: AbortSignal.timeout(10_000),
        });
        const json = await res.json();
        if (res.ok) accept(json);
        else {
          if (json.view) accept(json.view);
          if (res.status !== 409) setError(json.error ?? "That didn't work.");
        }
      } catch {
        setError("Connection problem — try again.");
        void refetch();
      } finally {
        setSending(false);
      }
    },
    [ceremonyId, accept, sending, refetch],
  );

  // Host keyboard shortcuts: → / Space next, P pause/resume, R repeat, S skip.
  useEffect(() => {
    if (!isHost) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input, textarea, select, dialog")) return;
      const { phase, paused } = view.payload;
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        void send(phase === "lobby" ? "start" : "next");
      } else if (e.key.toLowerCase() === "p" && phase !== "lobby") void send(paused ? "resume" : "pause");
      else if (e.key.toLowerCase() === "r") void send("repeat");
      else if (e.key.toLowerCase() === "s") void send("skip");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isHost, view.payload, send]);

  function toggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    if (next) void unlockAudio().then(() => setNeedsTap(!audioReady()));
  }

  const { phase, paused, award } = view.payload;
  const inAward = ["award_intro", "nominees", "drumroll", "winner"].includes(phase);
  const nextLabel =
    phase === "lobby" ? "Start ceremony"
    : phase === "opening" ? "First award"
    : phase === "award_intro" ? ((view.payload.nomineeCount ?? 0) > 0 ? "Introduce nominees" : "Open the envelope")
    : phase === "nominees" ? ((view.payload.nominees?.length ?? 0) < (view.payload.nomineeCount ?? 0) ? "Next nominee" : "Open the envelope")
    : phase === "drumroll" ? "Reveal the winner"
    : phase === "winner" ? (award && award.index + 1 < award.total ? "Next award" : "Grand finale")
    : "";

  return (
    <div className="relative min-h-dvh bg-ink">
      <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between gap-3 bg-gradient-to-b from-ink to-transparent px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <LogoMark className="size-8 shrink-0" />
          <span className="truncate text-sm text-muted">{view.payload.ceremony.name}</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="mr-2 hidden items-center gap-1.5 text-xs text-faint sm:flex" role="status">
            {connected ? <Wifi className="size-3.5 text-success" aria-hidden /> : <WifiOff className="size-3.5 text-ember" aria-hidden />}
            {connected ? "Live" : "Reconnecting…"}
          </span>
          <button type="button" onClick={toggleSound} className="rounded-full p-2.5 text-muted hover:bg-white/5 hover:text-snow" aria-pressed={soundOn} aria-label={soundOn ? "Turn sound off" : "Turn sound on"}>
            {soundOn ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
          </button>
          <button type="button" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())} className="hidden rounded-full p-2.5 text-muted hover:bg-white/5 hover:text-snow sm:block" aria-label="Toggle full screen">
            <Expand className="size-5" />
          </button>
          <Link href={exitHref} className="rounded-full p-2.5 text-muted hover:bg-white/5 hover:text-snow" aria-label="Leave the stage"><X className="size-5" /></Link>
        </div>
      </header>

      {soundOn && needsTap ? (
        <p className="fixed left-1/2 top-16 z-40 -translate-x-1/2 rounded-full border border-gold/30 bg-plum/90 px-4 py-1.5 text-xs text-gold-light">🔊 Tap anywhere for sound</p>
      ) : null}

      <main id="main" className={isHost ? "pb-36" : ""}>
        <Stage payload={view.payload} />
        {phase === "ended" ? (
          <div className="relative z-10 -mt-24 pb-16 text-center">
            <Link href={`/ceremony/${slug}/results`} className="text-gold-light underline">Go to the Hall of Fame</Link>
          </div>
        ) : null}
      </main>

      {isHost && phase !== "ended" ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-gold/20 bg-plum/95 backdrop-blur-xl" role="toolbar" aria-label="Host controls">
          <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-faint">
              <p className="font-semibold uppercase tracking-widest text-gold">Host controls</p>
              <p className="mt-0.5">{inAward && award ? `${award.name} · ${award.index + 1}/${award.total}` : phase === "finale" ? "Grand finale" : phase === "lobby" ? "Waiting to start" : "Opening"}{paused ? " · Paused" : ""}</p>
              {error ? <p role="alert" className="mt-1 text-danger">{error}</p> : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {inAward ? (
                <>
                  <Button size="sm" variant="ghost" icon={<Redo2 className="size-4" />} onClick={() => send("repeat")} disabled={sending || paused} title="Repeat this award (R)">Repeat</Button>
                  <Button size="sm" variant="ghost" icon={<SkipForward className="size-4" />} onClick={() => send("skip")} disabled={sending || paused} title="Skip this award (S)">Skip</Button>
                </>
              ) : null}
              {phase !== "lobby" ? (
                <Button size="sm" variant="outline" icon={paused ? <Play className="size-4" /> : <Pause className="size-4" />} onClick={() => send(paused ? "resume" : "pause")} disabled={sending} title="Pause or resume (P)">
                  {paused ? "Resume" : "Pause"}
                </Button>
              ) : null}
              <Button size="sm" variant="danger" icon={<Power className="size-4" />} onClick={() => endDialog.current?.showModal()} disabled={sending}>End</Button>
              {nextLabel ? (
                <Button onClick={() => send(phase === "lobby" ? "start" : "next")} loading={sending} disabled={paused} icon={<ChevronRight className="size-4" />} className="flex-row-reverse" title="Next (→ or Space)">
                  {nextLabel}
                </Button>
              ) : null}
            </div>
          </div>
          <dialog ref={endDialog} aria-labelledby="end-title" className="m-auto w-[min(92vw,28rem)] rounded-2xl border border-gold/20 bg-plum p-6 text-snow backdrop:bg-black/70">
            <h2 id="end-title" className="font-display text-2xl">End the ceremony?</h2>
            <p className="mt-3 text-sm text-muted">Everyone sees the closing screen. Unrevealed awards stay sealed until you publish the results.</p>
            <div className="mt-6 flex justify-end gap-3">
              <Button variant="ghost" onClick={() => endDialog.current?.close()}>Cancel</Button>
              <Button variant="danger" onClick={() => (endDialog.current?.close(), void send("end"))}>End ceremony</Button>
            </div>
          </dialog>
        </div>
      ) : null}
    </div>
  );
}
