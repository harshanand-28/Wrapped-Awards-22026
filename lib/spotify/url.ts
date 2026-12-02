/** Spotify share-URL validation (shared by client and server). See lib/spotify/link.ts. */

export const ALLOWED_SPOTIFY_HOSTS = new Set(["open.spotify.com", "www.spotify.com", "spotify.com", "spotify.link", "spotify.app.link"]);

const MAX_URL_LENGTH = 300;

export type UrlCheck = { ok: true; url: string } | { ok: false; reason: string };

export function validateSpotifyUrl(raw: unknown): UrlCheck {
  if (typeof raw !== "string" || !raw.trim()) return { ok: false, reason: "Paste your Wrapped share link." };
  const trimmed = raw.trim();
  if (trimmed.length > MAX_URL_LENGTH) return { ok: false, reason: "That link is too long." };
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return { ok: false, reason: "That doesn't look like a link." };
  }
  if (url.protocol !== "https:") return { ok: false, reason: "Only secure (https) Spotify links are supported." };
  if (url.username || url.password) return { ok: false, reason: "That link format isn't supported." };
  if (url.port && url.port !== "443") return { ok: false, reason: "That link format isn't supported." };
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!ALLOWED_SPOTIFY_HOSTS.has(host)) return { ok: false, reason: "Only Spotify share links (spotify.com or spotify.link) are supported." };
  url.hostname = host;
  url.hash = "";
  url.port = "";
  return { ok: true, url: url.toString() };
}

