"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ImagePlus, ScanText, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/shared/button";
import { Notice } from "@/components/shared/notice";
import { checkImage, IMAGE_LIMITS } from "@/lib/extraction/image-file";
import type { ExtractedWrapped } from "@/lib/extraction/parse-wrapped-text";
import type { OcrProgress } from "@/lib/extraction/ocr";

type Picked = { file: File; url: string };

export function ScreenshotImport({ onExtracted }: { onExtracted: (r: ExtractedWrapped) => void }) {
  const inputId = useId();
  const [picked, setPicked] = useState<Picked[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [progress, setProgress] = useState<OcrProgress | null>(null);
  const [running, setRunning] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const urls = useRef<string[]>([]);

  // Release object URLs: nothing about the images outlives this component.
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  async function onFiles(list: FileList | null) {
    if (!list) return;
    const incoming = [...list].slice(0, IMAGE_LIMITS.maxFiles - picked.length);
    const errs: string[] = [];
    if (list.length > incoming.length) errs.push(`Up to ${IMAGE_LIMITS.maxFiles} screenshots at a time.`);
    const ok: Picked[] = [];
    for (const file of incoming) {
      const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
      const check = checkImage(file, header);
      if (!check.ok) errs.push(check.reason);
      else {
        const url = URL.createObjectURL(file);
        urls.current.push(url);
        ok.push({ file, url });
      }
    }
    setErrors(errs);
    setPicked((p) => [...p, ...ok]);
  }

  function remove(i: number) {
    setPicked((p) => {
      URL.revokeObjectURL(p[i].url);
      return p.filter((_, j) => j !== i);
    });
  }

  async function run() {
    setRunning(true);
    setFailed(false);
    setSummary(null);
    try {
      const { extractFromScreenshots } = await import("@/lib/extraction/ocr");
      const { result } = await extractFromScreenshots(picked.map((p) => p.file), setProgress);
      const found = result.topArtists.length + result.topTracks.length + [result.listeningMinutes, result.artistPercentile, result.topSongStreams].filter(Boolean).length;
      setSummary(
        found
          ? `Found ${result.topArtists.length} artist${result.topArtists.length === 1 ? "" : "s"}, ${result.topTracks.length} song${result.topTracks.length === 1 ? "" : "s"}${result.listeningMinutes ? " and your listening minutes" : ""}. Check everything below — OCR makes mistakes.`
          : "We couldn't read any Wrapped details from these images. Try a clearer screenshot of your summary card, or type your details below.",
      );
      if (found) onExtracted(result);
    } catch (e) {
      console.error(e);
      setFailed(true);
    } finally {
      setRunning(false);
      setProgress(null);
    }
  }

  const pct = progress ? Math.round(((progress.file - 1 + progress.progress) / progress.files) * 100) : 0;

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 text-sm text-muted">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
        Text is read on this device. Your screenshots are never uploaded or stored.
      </p>
      <label
        htmlFor={inputId}
        className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-white/15 bg-ink/40 px-6 py-10 text-center transition-colors hover:border-gold/50 has-[:focus-visible]:border-gold"
      >
        <ImagePlus className="size-8 text-gold" aria-hidden />
        <span className="font-medium">Choose Wrapped screenshots</span>
        <span className="text-sm text-faint">PNG, JPG or WebP · up to {IMAGE_LIMITS.maxFiles} images · 10 MB each. The summary card works best.</span>
        <input id={inputId} type="file" accept={IMAGE_LIMITS.types.join(",")} multiple className="sr-only" onChange={(e) => (onFiles(e.target.files), (e.target.value = ""))} disabled={running} />
      </label>
      {errors.map((e) => <Notice key={e} tone="warning">{e}</Notice>)}
      {picked.length ? (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6" aria-label="Selected screenshots">
          {picked.map((p, i) => (
            <li key={p.url} className="relative aspect-[9/16] overflow-hidden rounded-xl border border-white/10">
              {/* eslint-disable-next-line @next/next/no-img-element -- local object URL preview */}
              <img src={p.url} alt={`Screenshot ${i + 1}`} className="size-full object-cover" />
              <button type="button" onClick={() => remove(i)} disabled={running} className="absolute right-1 top-1 rounded-full bg-ink/80 p-1" aria-label={`Remove screenshot ${i + 1}`}>
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {picked.length ? (
        <Button type="button" onClick={run} loading={running} icon={<ScanText className="size-4" />}>
          {running ? "Reading screenshots…" : "Read my screenshots"}
        </Button>
      ) : null}
      {running ? (
        <div role="status" aria-live="polite">
          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-energy transition-[width] duration-300" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-xs text-faint">
            {progress ? `Image ${progress.file} of ${progress.files} · ${progress.status}` : "Preparing the on-device reader (first time takes a few seconds)…"}
          </p>
        </div>
      ) : null}
      {summary ? <Notice tone={summary.startsWith("Found") ? "success" : "warning"}>{summary}</Notice> : null}
      {failed ? <Notice tone="error">The screenshot reader couldn&apos;t start on this device. You can still type your details below.</Notice> : null}
    </div>
  );
}
