"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Camera, Keyboard, Link2, Plus, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/shared/button";
import { Checkbox, Field, Input, Select } from "@/components/shared/field";
import { Notice } from "@/components/shared/notice";
import { GENRE_LABELS, GENRES, COUNTRY_CODES, countryName } from "@/lib/awards/vocabulary";
import { saveSubmissionAction } from "@/lib/submissions/actions";
import {
  applyExtraction,
  countSuggestions,
  rowId,
  toPayload,
  type ArtistRow,
  type EditorState,
  type Origin,
  type ScalarKey,
  type TrackRow,
} from "@/lib/submissions/editor-state";
import { cn } from "@/lib/utils/cn";
import { LinkImport } from "./link-import";
import { ScreenshotImport } from "./screenshot-import";

const METHODS = [
  { value: "screenshot", label: "Screenshots", hint: "Recommended — fills things in for you", Icon: Camera },
  { value: "link", label: "Share link", hint: "Paste your Wrapped link", Icon: Link2 },
  { value: "manual", label: "Type it in", hint: "Enter what you know", Icon: Keyboard },
] as const;

const SCALARS: Array<{ key: ScalarKey; label: string; hint: string; inputMode: "numeric" | "decimal" | "text"; placeholder: string }> = [
  { key: "listeningMinutes", label: "Minutes listened", hint: "Your total for the year.", inputMode: "numeric", placeholder: "e.g. 48,392" },
  { key: "artistPercentile", label: "Top-artist listener percentile", hint: "“Top X% of listeners” for your #1 artist — enter X.", inputMode: "decimal", placeholder: "e.g. 0.5" },
  { key: "topSongStreams", label: "Plays of your #1 song", hint: "How many times you played your top song.", inputMode: "numeric", placeholder: "e.g. 212" },
  { key: "topAlbum", label: "Top album", hint: "If your Wrapped shows one.", inputMode: "text", placeholder: "Album title" },
];

const COUNTRY_OPTIONS = COUNTRY_CODES.map((c) => ({ code: c, name: countryName(c) })).sort((a, b) => a.name.localeCompare(b.name));

function SuggestedBadge({ origin, confidence }: { origin: Origin; confidence?: number }) {
  if (origin === "typed") return null;
  const low = confidence !== undefined && confidence < 0.6;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wider", low ? "border-ember/50 text-ember" : "border-pink/40 text-pink")}>
      <Sparkles className="size-3" aria-hidden />
      {origin === "ocr" ? "From screenshot" : "From link"}{low ? " · check" : ""}
    </span>
  );
}

type Props = {
  ceremonyId: string;
  ceremonySlug: string;
  edition: number;
  initial: EditorState;
  hasExisting: boolean;
  alreadySubmitted: boolean;
};

export function SubmissionEditor({ ceremonyId, ceremonySlug, edition, initial, hasExisting, alreadySubmitted }: Props) {
  const router = useRouter();
  const [state, setState] = useState<EditorState>(initial);
  const [started, setStarted] = useState(hasExisting);
  const [confirmed, setConfirmed] = useState(false);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string; fields?: Record<string, string> } | null>(null);
  const suggestions = useMemo(() => countSuggestions(state), [state]);

  const update = (fn: (s: EditorState) => void) => setState((prev) => {
    const next = structuredClone(prev);
    fn(next);
    return next;
  });

  function save(submit: boolean) {
    setResult(null);
    start(async () => {
      const r = await saveSubmissionAction(toPayload(state, ceremonyId, { submit, confirmed: submit ? confirmed : false }));
      if (!r.ok) {
        setResult({ ok: false, message: r.error, fields: r.fieldErrors });
        return;
      }
      if (submit) router.push(`/ceremony/${ceremonySlug}/participant?saved=1`);
      else setResult({ ok: true, message: "Draft saved. Suggested values stay unconfirmed until you submit." });
    });
  }

  const fieldErr = (path: string) => result?.fields?.[path];

  return (
    <div className="space-y-8">
      <section aria-labelledby="method-heading" className="panel p-6 sm:p-8">
        <h2 id="method-heading" className="font-display text-2xl">How would you like to add your Wrapped?</h2>
        <div role="radiogroup" aria-labelledby="method-heading" className="mt-5 grid gap-3 sm:grid-cols-3">
          {METHODS.map(({ value, label, hint, Icon }) => {
            const active = state.method === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => (update((s) => void (s.method = value)), setStarted(true))}
                className={cn("rounded-2xl border p-4 text-left transition-colors", active ? "border-gold bg-gold/10" : "border-white/10 hover:border-white/25")}
              >
                <Icon className={cn("size-5", active ? "text-gold" : "text-faint")} aria-hidden />
                <p className="mt-3 font-semibold">{label}</p>
                <p className="mt-0.5 text-sm text-muted">{hint}</p>
              </button>
            );
          })}
        </div>
        {started && state.method === "screenshot" ? (
          <div className="mt-6"><ScreenshotImport onExtracted={(r) => setState((s) => applyExtraction(s, r, "ocr"))} /></div>
        ) : null}
        {started && state.method === "link" ? (
          <div className="mt-6">
            <LinkImport ceremonyId={ceremonyId} url={state.sourceUrl} onUrl={(u) => update((s) => void (s.sourceUrl = u))} onExtracted={(r) => setState((s) => applyExtraction(s, r, "link"))} />
            {fieldErr("sourceUrl") ? <p role="alert" className="mt-2 text-sm text-danger">{fieldErr("sourceUrl")}</p> : null}
          </div>
        ) : null}
      </section>

      {started ? (
        <>
          {suggestions ? (
            <Notice tone="info" title={`${suggestions} suggested value${suggestions === 1 ? "" : "s"} to check`}>
              Values marked <span className="text-pink">From screenshot</span> or <span className="text-pink">From link</span> were read automatically. Correct anything that&apos;s wrong — editing a value makes it yours.
            </Notice>
          ) : null}

          <section aria-labelledby="stats-heading" className="panel space-y-6 p-6 sm:p-8">
            <div>
              <h2 id="stats-heading" className="font-display text-2xl">Your numbers</h2>
              <p className="mt-1 text-sm text-muted">Leave anything blank, or tick “Not available” if your Wrapped doesn&apos;t show it. We never guess.</p>
            </div>
            <Field label="Which year's Wrapped is this?" htmlFor="wrappedYear" error={fieldErr("wrappedYear")} hint={state.wrappedYear !== String(edition) ? `Only ${edition} statistics are compared in this ceremony.` : undefined}>
              <Input id="wrappedYear" type="number" inputMode="numeric" min={2015} max={2100} className="max-w-40" value={state.wrappedYear} onChange={(e) => update((s) => void (s.wrappedYear = e.target.value))} />
            </Field>
            <div className="grid gap-6 sm:grid-cols-2">
              {SCALARS.map(({ key, label, hint, inputMode, placeholder }) => {
                const s = state.scalars[key];
                const id = `stat-${key}`;
                const err = fieldErr(`stats.${key}.value`);
                return (
                  <div key={key}>
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor={id} className="text-sm font-medium text-muted">{label}</label>
                      <SuggestedBadge origin={s.origin} confidence={s.confidence} />
                    </div>
                    <Input
                      id={id}
                      inputMode={inputMode}
                      placeholder={placeholder}
                      value={s.na ? "" : s.value}
                      disabled={s.na}
                      aria-invalid={err ? true : undefined}
                      aria-describedby={`${id}-hint`}
                      className={cn(s.origin !== "typed" && s.value && "border-pink/50")}
                      onChange={(e) => update((st) => void (st.scalars[key] = { value: e.target.value, origin: "typed", na: false }))}
                    />
                    <p id={`${id}-hint`} className="mt-1.5 text-xs text-faint">{hint}</p>
                    {err ? <p role="alert" className="mt-1 text-sm text-danger">{err}</p> : null}
                    <Checkbox id={`${id}-na`} className="mt-2" label="Not available" checked={s.na} onChange={(e) => update((st) => void (st.scalars[key] = { value: "", origin: "typed", na: e.target.checked }))} />
                  </div>
                );
              })}
            </div>
          </section>

          <ListSection
            title="Top artists"
            description="In order, up to 10. Optional details help with awards like International Explorer and Most Unpredictable."
            na={state.artistsNA}
            onNa={(v) => update((s) => void (s.artistsNA = v))}
            onAdd={() => update((s) => void s.artists.push({ id: rowId(), name: "", origin: "typed", country: "", genres: [] }))}
            canAdd={state.artists.length < 10}
            addLabel="Add artist"
            error={fieldErr("topArtists")}
          >
            {state.artists.map((a, i) => (
              <ArtistEditor
                key={a.id}
                index={i}
                row={a}
                count={state.artists.length}
                error={fieldErr(`topArtists.${i}.name`)}
                onChange={(row) => update((s) => void (s.artists[i] = row))}
                onMove={(d) => update((s) => void s.artists.splice(i + d, 0, s.artists.splice(i, 1)[0]))}
                onRemove={() => update((s) => void s.artists.splice(i, 1))}
              />
            ))}
          </ListSection>

          <ListSection
            title="Top songs"
            description="In order, up to 10. Release years power the Old Soul and Walking Nostalgia awards."
            na={state.tracksNA}
            onNa={(v) => update((s) => void (s.tracksNA = v))}
            onAdd={() => update((s) => void s.tracks.push({ id: rowId(), title: "", artist: "", origin: "typed", year: "", bollywood: "" }))}
            canAdd={state.tracks.length < 10}
            addLabel="Add song"
            error={fieldErr("topTracks")}
          >
            {state.tracks.map((t, i) => (
              <TrackEditor
                key={t.id}
                index={i}
                row={t}
                count={state.tracks.length}
                onChange={(row) => update((s) => void (s.tracks[i] = row))}
                onMove={(d) => update((s) => void s.tracks.splice(i + d, 0, s.tracks.splice(i, 1)[0]))}
                onRemove={() => update((s) => void s.tracks.splice(i, 1))}
              />
            ))}
          </ListSection>

          <section aria-labelledby="confirm-heading" className="panel space-y-5 border-gold/30 p-6 sm:p-8">
            <h2 id="confirm-heading" className="font-display text-2xl">Confirm & submit</h2>
            <Checkbox
              id="confirm"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              label="I've checked these details and they match my own Wrapped. I understand the host can see my submission, and that my statistics may be shown with any awards I'm nominated for or win."
            />
            {fieldErr("confirmed") ? <p role="alert" className="text-sm text-danger">{fieldErr("confirmed")}</p> : null}
            {result ? <Notice tone={result.ok ? "success" : "error"}>{result.message}</Notice> : null}
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              {!alreadySubmitted ? <Button type="button" variant="ghost" onClick={() => save(false)} loading={pending}>Save draft</Button> : null}
              <Button type="button" size="lg" onClick={() => save(true)} loading={pending} disabled={!confirmed}>
                {alreadySubmitted ? "Update submission" : "Submit my Wrapped"}
              </Button>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}

function ListSection(props: { title: string; description: string; na: boolean; onNa: (v: boolean) => void; onAdd: () => void; canAdd: boolean; addLabel: string; error?: string; children: React.ReactNode }) {
  const id = props.title.toLowerCase().replace(/\s+/g, "-");
  return (
    <section aria-labelledby={id} className="panel space-y-5 p-6 sm:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id={id} className="font-display text-2xl">{props.title}</h2>
          <p className="mt-1 text-sm text-muted">{props.description}</p>
        </div>
        <Checkbox id={`${id}-na`} label="Not available" checked={props.na} onChange={(e) => props.onNa(e.target.checked)} />
      </div>
      {props.error ? <p role="alert" className="text-sm text-danger">{props.error}</p> : null}
      {!props.na ? (
        <>
          <ol className="space-y-3">{props.children}</ol>
          {props.canAdd ? <Button type="button" variant="outline" size="sm" icon={<Plus className="size-4" />} onClick={props.onAdd}>{props.addLabel}</Button> : null}
        </>
      ) : null}
    </section>
  );
}

function RowControls({ index, count, label, onMove, onRemove }: { index: number; count: number; label: string; onMove: (d: -1 | 1) => void; onRemove: () => void }) {
  const btn = "rounded-lg p-2 text-faint hover:bg-white/5 hover:text-snow disabled:opacity-30";
  return (
    <div className="flex shrink-0 items-center">
      <button type="button" className={btn} onClick={() => onMove(-1)} disabled={index === 0} aria-label={`Move ${label} up`}><ArrowUp className="size-4" /></button>
      <button type="button" className={btn} onClick={() => onMove(1)} disabled={index === count - 1} aria-label={`Move ${label} down`}><ArrowDown className="size-4" /></button>
      <button type="button" className={cn(btn, "hover:text-danger")} onClick={onRemove} aria-label={`Remove ${label}`}><Trash2 className="size-4" /></button>
    </div>
  );
}

function ArtistEditor({ index, row, count, error, onChange, onMove, onRemove }: { index: number; row: ArtistRow; count: number; error?: string; onChange: (r: ArtistRow) => void; onMove: (d: -1 | 1) => void; onRemove: () => void }) {
  const id = `artist-${row.id}`;
  return (
    <li className={cn("rounded-xl border bg-ink/40 p-3", row.origin !== "typed" ? "border-pink/40" : "border-white/10")}>
      <div className="flex items-center gap-2">
        <span className="stat-number w-7 shrink-0 text-center text-xl text-gold" aria-hidden>{index + 1}</span>
        <label htmlFor={id} className="sr-only">Artist {index + 1}</label>
        <Input id={id} value={row.name} placeholder="Artist name" maxLength={120} className="h-10" aria-invalid={error ? true : undefined}
          onChange={(e) => onChange({ ...row, name: e.target.value, origin: "typed", confidence: undefined })} />
        <RowControls index={index} count={count} label={row.name || `artist ${index + 1}`} onMove={onMove} onRemove={onRemove} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 pl-9">
        <SuggestedBadge origin={row.origin} confidence={row.confidence} />
        {error ? <span role="alert" className="text-xs text-danger">{error}</span> : null}
        <details className="w-full text-sm">
          <summary className="cursor-pointer text-faint hover:text-snow">Optional details{row.country || row.genres.length ? ` · ${[row.country && countryName(row.country), ...row.genres.map((g) => GENRE_LABELS[g as keyof typeof GENRE_LABELS])].filter(Boolean).join(", ")}` : ""}</summary>
          <div className="mt-3 grid gap-4 sm:grid-cols-[14rem_1fr]">
            <div>
              <label htmlFor={`${id}-country`} className="mb-1 block text-xs text-muted">Artist&apos;s country</label>
              <Select id={`${id}-country`} className="h-10" value={row.country} onChange={(e) => onChange({ ...row, country: e.target.value })}>
                <option value="">Don&apos;t know</option>
                {COUNTRY_OPTIONS.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
              </Select>
            </div>
            <fieldset>
              <legend className="mb-1 text-xs text-muted">Genres (up to 3)</legend>
              <div className="flex flex-wrap gap-1.5">
                {GENRES.map((g) => {
                  const on = row.genres.includes(g);
                  return (
                    <button key={g} type="button" aria-pressed={on} disabled={!on && row.genres.length >= 3}
                      onClick={() => onChange({ ...row, genres: on ? row.genres.filter((x) => x !== g) : [...row.genres, g] })}
                      className={cn("rounded-full border px-2.5 py-1 text-xs transition-colors disabled:opacity-30", on ? "border-gold bg-gold/15 text-gold-light" : "border-white/10 text-muted hover:border-white/30")}>
                      {GENRE_LABELS[g]}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>
        </details>
      </div>
    </li>
  );
}

function TrackEditor({ index, row, count, onChange, onMove, onRemove }: { index: number; row: TrackRow; count: number; onChange: (r: TrackRow) => void; onMove: (d: -1 | 1) => void; onRemove: () => void }) {
  const id = `track-${row.id}`;
  return (
    <li className={cn("rounded-xl border bg-ink/40 p-3", row.origin !== "typed" ? "border-pink/40" : "border-white/10")}>
      <div className="flex items-center gap-2">
        <span className="stat-number w-7 shrink-0 text-center text-xl text-gold" aria-hidden>{index + 1}</span>
        <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
          <label htmlFor={id} className="sr-only">Song {index + 1} title</label>
          <Input id={id} value={row.title} placeholder="Song title" maxLength={160} className="h-10" onChange={(e) => onChange({ ...row, title: e.target.value, origin: "typed", confidence: undefined })} />
          <label htmlFor={`${id}-artist`} className="sr-only">Song {index + 1} artist</label>
          <Input id={`${id}-artist`} value={row.artist} placeholder="Artist (optional)" maxLength={120} className="h-10" onChange={(e) => onChange({ ...row, artist: e.target.value })} />
        </div>
        <RowControls index={index} count={count} label={row.title || `song ${index + 1}`} onMove={onMove} onRemove={onRemove} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3 pl-9">
        <SuggestedBadge origin={row.origin} confidence={row.confidence} />
        <label className="flex items-center gap-2 text-xs text-muted">
          Release year
          <Input inputMode="numeric" value={row.year} placeholder="—" maxLength={4} className="h-9 w-20 px-2"
            onChange={(e) => onChange({ ...row, year: e.target.value.replace(/\D/g, "").slice(0, 4) })} />
        </label>
        <label className="flex items-center gap-2 text-xs text-muted">
          Bollywood / Hindi film song?
          <Select value={row.bollywood} className="h-9 w-28 px-2" onChange={(e) => onChange({ ...row, bollywood: e.target.value as TrackRow["bollywood"] })}>
            <option value="">Not sure</option>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </Select>
        </label>
      </div>
    </li>
  );
}
