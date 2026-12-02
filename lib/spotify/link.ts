/**
 * Spotify share-link handling. This is an OPTIONAL, best-effort source:
 *  - Only https URLs on an explicit host allowlist are accepted (SSRF protection).
 *  - Redirects are followed manually and every hop is re-validated.
 *  - Only the public HTML <meta> preview tags (Open Graph / Twitter) are read —
 *    the same data any chat app shows for a link. No private endpoints, no
 *    authentication, no scraping of rendered content, no bot-protection bypass.
 *  - Spotify's public pages generally do NOT include personal statistics, so
 *    callers must treat anything returned as an unverified suggestion.
 */

import { validateSpotifyUrl } from "./url";

export { ALLOWED_SPOTIFY_HOSTS, validateSpotifyUrl, type UrlCheck } from "./url";

const MAX_REDIRECTS = 3;
const MAX_BYTES = 512 * 1024;
const TIMEOUT_MS = 6000;

export type LinkPreview = { finalUrl: string; title: string | null; description: string | null; siteName: string | null };

export class LinkFetchError extends Error {
  constructor(public code: "invalid" | "redirect_blocked" | "too_many_redirects" | "not_html" | "too_large" | "http_error" | "network") {
    super(code);
  }
}

function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** Extracts a meta tag's content regardless of attribute order. */
export function readMeta(html: string, key: string): string | null {
  const head = html.slice(0, 200_000);
  const tags = head.match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of tags) {
    const name = tag.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1];
    if (name?.toLowerCase() === key) {
      const content = tag.match(/\bcontent\s*=\s*"([^"]*)"|\bcontent\s*=\s*'([^']*)'/i);
      const value = content?.[1] ?? content?.[2];
      if (value) return decodeEntities(value).replace(/\s+/g, " ").trim().slice(0, 500);
    }
  }
  return null;
}

async function readCapped(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel();
      break; // preview tags live in <head>; a truncated body is fine
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

export async function fetchPublicPreview(rawUrl: string, fetchImpl: typeof fetch = fetch): Promise<LinkPreview> {
  const first = validateSpotifyUrl(rawUrl);
  if (!first.ok) throw new LinkFetchError("invalid");
  let current = first.url;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    let res: Response;
    try {
      res = await fetchImpl(current, {
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { accept: "text/html", "user-agent": "Mozilla/5.0 (compatible; LinkPreview/1.0)" },
      });
    } catch {
      throw new LinkFetchError("network");
    }
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) throw new LinkFetchError("http_error");
      const next = validateSpotifyUrl(new URL(location, current).toString());
      if (!next.ok) throw new LinkFetchError("redirect_blocked");
      current = next.url;
      continue;
    }
    if (!res.ok) throw new LinkFetchError("http_error");
    const type = res.headers.get("content-type") ?? "";
    if (!type.includes("text/html")) throw new LinkFetchError("not_html");
    const html = await readCapped(res);
    return {
      finalUrl: current,
      title: readMeta(html, "og:title") ?? readMeta(html, "twitter:title"),
      description: readMeta(html, "og:description") ?? readMeta(html, "twitter:description"),
      siteName: readMeta(html, "og:site_name"),
    };
  }
  throw new LinkFetchError("too_many_redirects");
}

export type PreviewSuggestions = { wrappedYear?: number; listeningMinutes?: number; personalDataFound: boolean };

/** Pulls only clearly-stated facts out of preview text. Usually finds nothing personal. */
export function interpretPreview(p: Pick<LinkPreview, "title" | "description">): PreviewSuggestions {
  const text = `${p.title ?? ""} ${p.description ?? ""}`;
  const year = text.match(/\b(20\d{2})\b[^.]*wrapped|wrapped[^.]*\b(20\d{2})\b/i);
  const minutes = text.match(/(\d[\d,.]{2,9})\s*minutes/i);
  const out: PreviewSuggestions = { personalDataFound: false };
  if (year) out.wrappedYear = Number(year[1] ?? year[2]);
  if (minutes) {
    const n = Number(minutes[1].replace(/[,.]/g, ""));
    if (Number.isInteger(n) && n > 0) {
      out.listeningMinutes = n;
      out.personalDataFound = true;
    }
  }
  return out;
}
