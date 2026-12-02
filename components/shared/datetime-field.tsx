"use client";

import { useState } from "react";
import { Field, Input } from "./field";

function toLocalInput(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Shows a local datetime picker but submits an unambiguous UTC ISO string. */
export function DateTimeField({ name, label, defaultValue, error, hint }: { name: string; label: string; defaultValue?: string | null; error?: string; hint?: string }) {
  const [local, setLocal] = useState(() => toLocalInput(defaultValue));
  const iso = local ? new Date(local).toISOString() : "";
  return (
    <Field label={label} htmlFor={`${name}-local`} error={error} hint={hint}>
      <Input
        id={`${name}-local`}
        type="datetime-local"
        value={local}
        onChange={(e) => setLocal(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${name}-local-error` : undefined}
      />
      <input type="hidden" name={name} value={iso} />
    </Field>
  );
}
