"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ReactNode } from "react";
import type { ActionResult } from "@/lib/database/actions";
import { Button } from "./button";
import { Notice } from "./notice";

type Props = {
  action: () => Promise<ActionResult<unknown>>;
  children: ReactNode;
  variant?: "gold" | "energy" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  icon?: ReactNode;
  /** If set, shows a confirmation dialog first. */
  confirm?: { title: string; body: ReactNode; confirmLabel: string };
  onSuccess?: (data: unknown) => void;
  className?: string;
  disabled?: boolean;
  showSuccess?: boolean;
};

/** Runs a bound server action with pending state, optional confirmation and inline result. */
export function ActionButton({ action, children, variant = "outline", size = "md", icon, confirm, onSuccess, className, disabled, showSuccess = true }: Props) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult<unknown> | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();

  function run() {
    dialog.current?.close();
    start(async () => {
      const r = await action();
      setResult(r);
      if (r.ok) {
        onSuccess?.(r.data);
        router.refresh();
      }
    });
  }

  return (
    <div className={className}>
      <Button type="button" variant={variant} size={size} icon={icon} loading={pending} disabled={disabled} onClick={() => (confirm ? dialog.current?.showModal() : run())}>
        {children}
      </Button>
      {result && (!result.ok || (showSuccess && result.message)) ? (
        <Notice tone={result.ok ? "success" : "error"} className="mt-3">{result.ok ? result.message : result.error}</Notice>
      ) : null}
      {confirm ? (
        <dialog
          ref={dialog}
          aria-labelledby="confirm-title"
          className="m-auto w-[min(92vw,28rem)] rounded-2xl border border-gold/20 bg-plum p-6 text-snow backdrop:bg-black/70 backdrop:backdrop-blur-sm"
        >
          <h2 id="confirm-title" className="font-display text-2xl">{confirm.title}</h2>
          <div className="mt-3 text-sm text-muted">{confirm.body}</div>
          <div className="mt-6 flex justify-end gap-3">
            <Button type="button" variant="ghost" onClick={() => dialog.current?.close()}>Cancel</Button>
            <Button type="button" variant={variant === "danger" ? "danger" : "gold"} onClick={run}>{confirm.confirmLabel}</Button>
          </div>
        </dialog>
      ) : null}
    </div>
  );
}
