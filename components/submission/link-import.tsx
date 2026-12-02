"use client";

import { useState } from "react";
import { Link2 } from "lucide-react";
import { Button } from "@/components/shared/button";
import { Field, Input } from "@/components/shared/field";
import { Notice } from "@/components/shared/notice";
import { validateSpotifyUrl } from "@/lib/spotify/url";
import type { ExtractedWrapped } from "@/lib/extraction/parse-wrapped-text";

type Result = { title: string | null; description: string | null; personal: boolean; note?: string };

export function LinkImport({ ceremonyId, url, onUrl, onExtracted }: { ceremonyId: string; url: string; onUrl: (u: string) => void; onExtracted: (r: ExtractedWrapped) => void }) {
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  async function check() {
    setResult(null);
    const local = validateSpotifyUrl(url);
    if (!local.ok) return setError(local.reason);
    setError(undefined);
    setLoading(true);
    try {
      const res = await fetch("/api/submissions/link-preview", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ceremonyId, url }) });
      const json = await res.json();
      if (!json.ok) return setError(json.error);
      onUrl(json.url);
      const s = json.suggestions as { wrappedYear?: number; listeningMinutes?: number; personalDataFound: boolean };
      setResult({ title: json.preview?.title ?? null, description: json.preview?.description ?? null, personal: s.personalDataFound, note: json.note });
      if (s.personalDataFound || s.wrappedYear) {
        onExtracted({
          topArtists: [],
          topTracks: [],
          ...(s.wrappedYear ? { wrappedYear: { value: s.wrappedYear, confidence: 1 } } : {}),
          ...(s.listeningMinutes ? { listeningMinutes: { value: s.listeningMinutes, confidence: 1 } } : {}),
        });
      }
    } catch {
      setError("We couldn't check that link right now.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <Field label="Your Wrapped share link" htmlFor="share-url" error={error} hint="From the Share button in your Wrapped. We only read the link's public preview — never your account.">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id="share-url"
            value={url}
            onChange={(e) => onUrl(e.target.value)}
            placeholder="https://spotify.link/…"
            inputMode="url"
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "share-url-error" : "share-url-hint"}
          />
          <Button type="button" variant="outline" onClick={check} loading={loading} icon={<Link2 className="size-4" />}>Check link</Button>
        </div>
      </Field>
      {result ? (
        <Notice tone={result.personal ? "success" : "info"} title={result.personal ? "We found some details in the public preview" : "Link saved — but it doesn't include your stats"}>
          {result.note ? <p>{result.note}</p> : null}
          {result.title ? <p className="mt-1">Preview title: <q>{result.title}</q></p> : null}
          <p className="mt-1">
            {result.personal
              ? "Review the suggested values below and fill in the rest."
              : "Wrapped share links usually only expose a generic preview. Add your details below, or switch to screenshots to fill them in automatically."}
          </p>
        </Notice>
      ) : null}
    </div>
  );
}
