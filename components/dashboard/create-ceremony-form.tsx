"use client";

import { useActionState, useState } from "react";
import { Radio, Sparkles, Users } from "lucide-react";
import { Button } from "@/components/shared/button";
import { Checkbox, Field, Input, Textarea } from "@/components/shared/field";
import { DateTimeField } from "@/components/shared/datetime-field";
import { Notice } from "@/components/shared/notice";
import { createCeremonyAction } from "@/lib/ceremony/host-actions";
import { cn } from "@/lib/utils/cn";
import { fieldAria, fieldError, type FormState } from "./form-helpers";

const MODES = [
  { value: "both", title: "Live + self-paced", body: "Host a live show, then everyone can explore the results.", Icon: Sparkles },
  { value: "live", title: "Live only", body: "One synchronised ceremony on everyone's screens.", Icon: Radio },
  { value: "self_paced", title: "Self-paced", body: "Publish the awards for everyone to explore any time.", Icon: Users },
] as const;

export function CreateCeremonyForm({ defaultHostName }: { defaultHostName: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createCeremonyAction, null);
  const [mode, setMode] = useState<string>("both");
  const [hostJoins, setHostJoins] = useState(true);

  return (
    <form action={action} className="space-y-8" noValidate>
      {state && !state.ok ? <Notice tone="error">{state.error}</Notice> : null}

      <section className="panel space-y-5 p-6 sm:p-8">
        <h2 className="font-display text-2xl">The basics</h2>
        <Field label="Ceremony name" htmlFor="name" error={fieldError(state, "name")}>
          <Input id="name" name="name" placeholder="The Squad Awards 2026" maxLength={80} required {...fieldAria(state, "name")} />
        </Field>
        <Field label="Short description (optional)" htmlFor="description" error={fieldError(state, "description")}>
          <Textarea id="description" name="description" maxLength={280} placeholder="Ten friends. One year of music. Zero mercy." {...fieldAria(state, "description")} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Edition" htmlFor="edition" error={fieldError(state, "edition")} hint="The Wrapped year being celebrated.">
            <Input id="edition" name="edition" type="number" inputMode="numeric" min={2015} max={2100} defaultValue={2026} {...fieldAria(state, "edition")} />
          </Field>
          <Field label="Max participants" htmlFor="capacity" error={fieldError(state, "capacity")} hint="Up to 20.">
            <Input id="capacity" name="capacity" type="number" inputMode="numeric" min={2} max={20} defaultValue={20} {...fieldAria(state, "capacity")} />
          </Field>
          <Field label="Min. submissions" htmlFor="minParticipants" error={fieldError(state, "minParticipants")} hint="Needed to lock.">
            <Input id="minParticipants" name="minParticipants" type="number" inputMode="numeric" min={2} max={20} defaultValue={2} {...fieldAria(state, "minParticipants")} />
          </Field>
        </div>
      </section>

      <section className="panel space-y-5 p-6 sm:p-8">
        <h2 className="font-display text-2xl">Ceremony format</h2>
        <fieldset>
          <legend className="sr-only">Ceremony mode</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {MODES.map(({ value, title, body, Icon }) => (
              <label
                key={value}
                className={cn(
                  "cursor-pointer rounded-2xl border p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold-light",
                  mode === value ? "border-gold bg-gold/10" : "border-white/10 hover:border-white/25",
                )}
              >
                <input type="radio" name="mode" value={value} checked={mode === value} onChange={() => setMode(value)} className="sr-only" />
                <Icon className={cn("size-5", mode === value ? "text-gold" : "text-faint")} aria-hidden />
                <p className="mt-3 font-semibold">{title}</p>
                <p className="mt-1 text-sm text-muted">{body}</p>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-5 sm:grid-cols-2">
          <DateTimeField name="submissionDeadline" label="Submission deadline (optional)" error={fieldError(state, "submissionDeadline")} />
          <DateTimeField name="scheduledAt" label="Ceremony date & time (optional)" error={fieldError(state, "scheduledAt")} />
        </div>
      </section>

      <section className="panel space-y-4 p-6 sm:p-8">
        <h2 className="font-display text-2xl">Are you competing too?</h2>
        <Checkbox
          id="hostParticipates"
          name="hostParticipates"
          checked={hostJoins}
          onChange={(e) => setHostJoins(e.target.checked)}
          label="Yes — add me as a participant so I can submit my own Wrapped. (Awards are always calculated by the app, never by the host.)"
        />
        {hostJoins ? (
          <Field label="Your display name in this ceremony" htmlFor="hostDisplayName" error={fieldError(state, "hostDisplayName")}>
            <Input id="hostDisplayName" name="hostDisplayName" defaultValue={defaultHostName} maxLength={40} {...fieldAria(state, "hostDisplayName")} />
          </Field>
        ) : null}
      </section>

      <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end">
        <p className="text-sm text-faint sm:mr-auto">You can change every setting later.</p>
        <Button type="submit" size="lg" loading={pending}>Create ceremony</Button>
      </div>
    </form>
  );
}
