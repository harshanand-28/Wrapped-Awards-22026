"use client";

import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { Button } from "./button";

export function CopyField({ value, label, shareTitle, shareText }: { value: string; label: string; shareTitle?: string; shareText?: string }) {
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const el = document.getElementById(`copy-${label}`) as HTMLInputElement | null;
      el?.select();
      document.execCommand?.("copy");
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div>
      <label htmlFor={`copy-${label}`} className="sr-only">{label}</label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id={`copy-${label}`}
          readOnly
          value={value}
          onFocus={(e) => e.currentTarget.select()}
          className="h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-ink/70 px-4 font-mono text-sm text-muted"
        />
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={copy} icon={copied ? <Check className="size-4" /> : <Copy className="size-4" />} className="flex-1 sm:flex-none">
            {copied ? "Copied" : "Copy"}
          </Button>
          {canShare ? (
            <Button
              type="button"
              variant="ghost"
              icon={<Share2 className="size-4" />}
              onClick={() => navigator.share({ title: shareTitle, text: shareText, url: value }).catch(() => undefined)}
            >
              Share
            </Button>
          ) : null}
        </div>
      </div>
      <p aria-live="polite" className="sr-only">{copied ? "Link copied to clipboard" : ""}</p>
    </div>
  );
}
