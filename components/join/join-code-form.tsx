"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/shared/button";
import { Field, Input } from "@/components/shared/field";

/** Accepts a full invitation URL or just the token and navigates to it. */
export function extractToken(input: string): string | null {
  const trimmed = input.trim();
  const match = trimmed.match(/\/join\/([A-Za-z0-9_-]{32,64})(?:[/?#]|$)/) ?? trimmed.match(/^([A-Za-z0-9_-]{32,64})$/);
  return match ? match[1] : null;
}

export function JoinCodeForm() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string>();
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const token = extractToken(value);
        if (!token) return setError("That doesn't look like an invitation link. Copy the full link your host sent.");
        router.push(`/join/${token}`);
      }}
    >
      <Field label="Invitation link" htmlFor="invite" error={error}>
        <Input
          id="invite"
          value={value}
          onChange={(e) => (setValue(e.target.value), setError(undefined))}
          placeholder="https://…/join/…"
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "invite-error" : undefined}
        />
      </Field>
      <Button type="submit" className="w-full">Continue</Button>
    </form>
  );
}
