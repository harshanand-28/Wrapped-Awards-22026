import { describe, expect, it, vi } from "vitest";
import { fetchPublicPreview, interpretPreview, LinkFetchError, readMeta, validateSpotifyUrl } from "@/lib/spotify/link";

describe("validateSpotifyUrl (SSRF protection)", () => {
  it.each([
    "https://open.spotify.com/wrapped/share/abc123",
    "https://spotify.link/AbCdEf",
    "https://www.spotify.com/us/wrapped/",
    "https://OPEN.SPOTIFY.COM./track/x",
  ])("accepts %s", (u) => expect(validateSpotifyUrl(u).ok).toBe(true));

  it.each([
    ["http://open.spotify.com/x", "non-https"],
    ["https://open.spotify.com.evil.com/x", "look-alike suffix"],
    ["https://evilspotify.com/x", "look-alike prefix"],
    ["https://user:pass@open.spotify.com/x", "credentials"],
    ["https://open.spotify.com:8443/x", "custom port"],
    ["https://127.0.0.1/x", "IP literal"],
    ["https://169.254.169.254/latest/meta-data", "cloud metadata"],
    ["https://localhost/x", "localhost"],
    ["file:///etc/passwd", "file scheme"],
    ["javascript:alert(1)", "javascript scheme"],
    ["not a url", "garbage"],
    [`https://open.spotify.com/${"a".repeat(400)}`, "too long"],
  ])("rejects %s (%s)", (u) => expect(validateSpotifyUrl(u).ok).toBe(false));

  it("strips fragments and normalises the host", () => {
    const r = validateSpotifyUrl("https://Open.Spotify.com/x?si=1#frag");
    expect(r).toEqual({ ok: true, url: "https://open.spotify.com/x?si=1" });
  });
});

function htmlResponse(html: string, status = 200, headers: Record<string, string> = {}) {
  return new Response(html, { status, headers: { "content-type": "text/html; charset=utf-8", ...headers } });
}

describe("fetchPublicPreview", () => {
  it("reads only Open Graph preview tags", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      htmlResponse(`<html><head><meta content="My 2026 Wrapped" property="og:title"><meta property="og:description" content="I listened to 48,000 minutes &amp; more"></head></html>`),
    );
    const p = await fetchPublicPreview("https://open.spotify.com/x", fetchMock);
    expect(p.title).toBe("My 2026 Wrapped");
    expect(p.description).toBe("I listened to 48,000 minutes & more");
    expect(fetchMock.mock.calls[0][1].redirect).toBe("manual");
  });

  it("follows allowed redirects and validates every hop", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: "https://open.spotify.com/final" } }))
      .mockResolvedValueOnce(htmlResponse(`<meta property="og:title" content="Final">`));
    const p = await fetchPublicPreview("https://spotify.link/abc", fetchMock);
    expect(p.finalUrl).toBe("https://open.spotify.com/final");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("refuses to follow a redirect to a disallowed or internal host", async () => {
    for (const location of ["http://169.254.169.254/", "https://internal.example/", "http://open.spotify.com/x"]) {
      const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 301, headers: { location } }));
      await expect(fetchPublicPreview("https://spotify.link/abc", fetchMock)).rejects.toMatchObject({ code: "redirect_blocked" });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    }
  });

  it("stops after too many redirects", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 302, headers: { location: "https://open.spotify.com/loop" } }));
    await expect(fetchPublicPreview("https://open.spotify.com/a", fetchMock)).rejects.toBeInstanceOf(LinkFetchError);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("rejects non-HTML responses and never fetches invalid URLs", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { headers: { "content-type": "application/json" } }));
    await expect(fetchPublicPreview("https://open.spotify.com/a", fetchMock)).rejects.toMatchObject({ code: "not_html" });
    const never = vi.fn();
    await expect(fetchPublicPreview("https://evil.com", never)).rejects.toMatchObject({ code: "invalid" });
    expect(never).not.toHaveBeenCalled();
  });
});

describe("interpretPreview", () => {
  it("reports when no personal data is present (the common case)", () => {
    expect(interpretPreview({ title: "2026 Wrapped on Spotify", description: null })).toEqual({ wrappedYear: 2026, personalDataFound: false });
  });

  it("extracts only explicit figures", () => {
    expect(interpretPreview({ title: "My Wrapped 2026", description: "48,392 minutes of music" })).toMatchObject({ listeningMinutes: 48392, personalDataFound: true });
  });

  it("parses meta tags regardless of attribute order or quotes", () => {
    expect(readMeta(`<meta name='twitter:title' content='Hi &#39;there&#39;'>`, "twitter:title")).toBe("Hi 'there'");
  });
});
