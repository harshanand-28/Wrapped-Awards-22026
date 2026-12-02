import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCeremonyAccess } from "@/lib/auth/guards";
import { getSessionUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/database/actions";
import { LIVE_ACTIONS } from "@/lib/ceremony/live-machine";
import { applyLiveAction, getLiveView, LiveError } from "@/lib/ceremony/live-server";

const noStore = { "cache-control": "no-store" };

async function access(id: string) {
  if (!z.string().uuid().safeParse(id).success) return null;
  const user = await getSessionUser();
  if (!user) return null;
  const a = await getCeremonyAccess({ id }, user);
  return a.ceremony && a.role ? { ...a, user } : null;
}

/** Current authoritative state — members only. Used on load, on realtime signals and on reconnect. */
export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const a = await access((await params).id);
  if (!a) return NextResponse.json({ error: "Not found" }, { status: 404, headers: noStore });
  const view = await getLiveView(a.ceremony!);
  return NextResponse.json({ ...view, role: a.role }, { headers: noStore });
}

const body = z.object({ action: z.enum(LIVE_ACTIONS), version: z.number().int().min(0) });

/** Host controls. Every action is validated server-side against the state machine. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const a = await access((await params).id);
  if (!a) return NextResponse.json({ error: "Not found" }, { status: 404, headers: noStore });
  if (a.role !== "host") return NextResponse.json({ error: "Only the host can control the ceremony." }, { status: 403, headers: noStore });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid action." }, { status: 400, headers: noStore });
  if (!(await rateLimit(`live:${a.user.id}`, 120, 60))) return NextResponse.json({ error: "Slow down a little." }, { status: 429, headers: noStore });
  try {
    const view = await applyLiveAction(a.ceremony!, parsed.data.action, parsed.data.version, a.user.id);
    return NextResponse.json(view, { headers: noStore });
  } catch (err) {
    if (err instanceof LiveError) return NextResponse.json({ error: err.message, view: err.view }, { status: err.status, headers: noStore });
    console.error("[live]", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500, headers: noStore });
  }
}
