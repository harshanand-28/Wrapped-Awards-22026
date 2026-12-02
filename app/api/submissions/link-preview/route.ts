import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AuthError, requireParticipant } from "@/lib/auth/guards";
import { rateLimit } from "@/lib/database/actions";
import { fetchPublicPreview, interpretPreview, LinkFetchError, validateSpotifyUrl } from "@/lib/spotify/link";

const body = z.object({ ceremonyId: z.string().uuid(), url: z.string().max(400) });

const MESSAGES: Record<LinkFetchError["code"], string> = {
  invalid: "That isn't a supported Spotify link.",
  redirect_blocked: "That link redirects somewhere we don't support.",
  too_many_redirects: "That link redirects too many times.",
  not_html: "That link doesn't point to a page we can read.",
  too_large: "That page is too large to read.",
  http_error: "Spotify didn't return a public page for that link.",
  network: "We couldn't reach Spotify just now.",
};

export async function POST(request: NextRequest) {
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  try {
    const { user } = await requireParticipant(parsed.data.ceremonyId);
    if (!(await rateLimit(`link-preview:${user.id}`, 10, 600))) {
      return NextResponse.json({ ok: false, error: "Too many link checks. Try again in a few minutes." }, { status: 429 });
    }
    const check = validateSpotifyUrl(parsed.data.url);
    if (!check.ok) return NextResponse.json({ ok: false, error: check.reason }, { status: 422 });
    try {
      const preview = await fetchPublicPreview(check.url);
      return NextResponse.json({ ok: true, url: check.url, preview, suggestions: interpretPreview(preview) });
    } catch (err) {
      const code = err instanceof LinkFetchError ? err.code : "network";
      // The URL is valid; retrieval just didn't work. The client falls back gracefully.
      return NextResponse.json({ ok: true, url: check.url, preview: null, suggestions: { personalDataFound: false }, note: MESSAGES[code] });
    }
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ ok: false, error: "Not allowed." }, { status: err.code === "unauthenticated" ? 401 : 403 });
    console.error("[link-preview]", err);
    return NextResponse.json({ ok: false, error: "Something went wrong." }, { status: 500 });
  }
}
