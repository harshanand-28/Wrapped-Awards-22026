import { Badge } from "@/components/shared/badge";
import { ceremonyStage, STAGE_LABELS, type CeremonyStage } from "@/lib/ceremony/status";

const TONES: Record<CeremonyStage, "gold" | "pink" | "ember" | "neutral" | "success"> = {
  collecting: "neutral",
  locked: "ember",
  reviewing: "ember",
  ready: "gold",
  live: "pink",
  ended: "neutral",
  published: "success",
};

export function StageBadge({ ceremony }: { ceremony: Parameters<typeof ceremonyStage>[0] }) {
  const stage = ceremonyStage(ceremony);
  return <Badge tone={TONES[stage]}>{stage === "live" ? <span className="size-1.5 animate-pulse rounded-full bg-pink" aria-hidden /> : null}{STAGE_LABELS[stage]}</Badge>;
}
