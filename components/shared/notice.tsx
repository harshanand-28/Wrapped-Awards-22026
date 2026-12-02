import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type Tone = "info" | "success" | "warning" | "error";

const tones: Record<Tone, { cls: string; Icon: typeof Info }> = {
  info: { cls: "border-white/15 bg-white/5 text-muted", Icon: Info },
  success: { cls: "border-success/40 bg-success/10 text-success", Icon: CheckCircle2 },
  warning: { cls: "border-ember/40 bg-ember/10 text-ember", Icon: AlertTriangle },
  error: { cls: "border-danger/40 bg-danger/10 text-danger", Icon: XCircle },
};

export function Notice({ tone = "info", title, children, className }: { tone?: Tone; title?: ReactNode; children?: ReactNode; className?: string }) {
  const { cls, Icon } = tones[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("flex gap-3 rounded-xl border px-4 py-3 text-sm", cls, className)}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={cn(title ? "mt-0.5" : "", "text-muted")}>{children}</div> : null}
      </div>
    </div>
  );
}
