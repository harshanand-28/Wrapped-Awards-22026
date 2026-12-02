import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getAwardDefinition } from "@/lib/awards/catalog";
import { resolveResultsAccess } from "@/lib/ceremony/results";
import { renderAwardCard } from "@/lib/sharing/card-image";
import { slugify } from "@/lib/security/slug";
import { getAdminSupabase } from "@/lib/supabase/admin";

export const runtime = "nodejs";

/** PNG award card. Same visibility rules as the results page. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ cardId: string }> }) {
  const { cardId } = await params;
  if (!z.string().uuid().safeParse(cardId).success) return new NextResponse("Not found", { status: 404 });
  const db = getAdminSupabase();
  const { data: card } = await db.from("share_cards").select("*, winners(*), award_categories(award_key)").eq("id", cardId).maybeSingle();
  if (!card || !card.winners) return new NextResponse("Not found", { status: 404 });
  const access = await resolveResultsAccess({ id: card.ceremony_id }, request.nextUrl.searchParams.get("k"));
  if (!access.allowed || !access.ceremony) return new NextResponse("Not found", { status: 404 });

  const w = card.winners;
  const ids = [w.participant_id, w.partner_participant_id].filter(Boolean) as string[];
  const [{ data: people }, { data: nom }] = await Promise.all([
    db.from("participants").select("id, display_name").in("id", ids),
    db.from("nominations").select("score_label").eq("award_id", w.award_id).eq("participant_id", w.participant_id).maybeSingle(),
  ]);
  const winnerName = ids.map((id) => people?.find((p) => p.id === id)?.display_name ?? "").filter(Boolean).join(" & ");
  const def = getAwardDefinition(card.award_categories?.award_key ?? "");
  const download = request.nextUrl.searchParams.get("download") === "1";
  const filename = `${slugify(`${def?.name ?? "award"}-${winnerName}`) || "award-card"}.png`;

  return renderAwardCard(
    {
      awardName: def?.name.replace(/^The /, "") ?? "Award",
      winnerName,
      commentary: w.commentary,
      ceremonyName: access.ceremony.name,
      edition: access.ceremony.edition,
      stat: nom?.score_label && nom.score_label.length < 40 ? nom.score_label : undefined,
    },
    {
      "cache-control": "private, max-age=300",
      ...(download ? { "content-disposition": `attachment; filename="${filename}"` } : {}),
    },
  );
}
