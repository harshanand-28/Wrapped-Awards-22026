import type { DataSource } from "@/lib/awards/types";
import { Badge } from "./badge";

const LABELS: Record<DataSource, { label: string; tone: "gold" | "pink" | "neutral" | "danger" | "success" }> = {
  user_provided: { label: "Typed by participant", tone: "neutral" },
  screenshot_confirmed: { label: "Screenshot, confirmed", tone: "pink" },
  authorised_source: { label: "Authorised source", tone: "success" },
  unverified: { label: "Unconfirmed — not used", tone: "danger" },
};

export function SourceBadge({ source }: { source: DataSource }) {
  const { label, tone } = LABELS[source];
  return <Badge tone={tone}>{label}</Badge>;
}
