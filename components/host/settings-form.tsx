"use client";

import { useActionState } from "react";
import { Button } from "@/components/shared/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/shared/field";
import { DateTimeField } from "@/components/shared/datetime-field";
import { Notice } from "@/components/shared/notice";
import { fieldAria, fieldError, type FormState } from "@/components/dashboard/form-helpers";
import { deleteCeremonyAction, updateSettingsAction } from "@/lib/ceremony/host-actions";
import type { Database } from "@/types/database";

type Ceremony = Database["public"]["Tables"]["ceremonies"]["Row"];

export function SettingsForm({ ceremony }: { ceremony: Ceremony }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateSettingsAction.bind(null, ceremony.id), null);
  const locked = Boolean(ceremony.submissions_locked_at);
  return (
    <form action={action} className="space-y-6" noValidate>
      {state ? <Notice tone={state.ok ? "success" : "error"}>{state.ok ? state.message : state.error}</Notice> : null}
      <section className="panel space-y-5 p-6">
        <h2 className="font-display text-2xl">Details</h2>
        <Field label="Ceremony name" htmlFor="name" error={fieldError(state, "name")}>
          <Input id="name" name="name" defaultValue={ceremony.name} maxLength={80} {...fieldAria(state, "name")} />
        </Field>
        <Field label="Description" htmlFor="description" error={fieldError(state, "description")}>
          <Textarea id="description" name="description" defaultValue={ceremony.description ?? ""} maxLength={280} {...fieldAria(state, "description")} />
        </Field>
        <Field label="Welcome message (shown when the live ceremony opens)" htmlFor="welcomeMessage" error={fieldError(state, "welcomeMessage")}
          hint="Leave blank for: “Welcome to a night of music, memories, questionable decisions and extraordinary musical achievements.”">
          <Textarea id="welcomeMessage" name="welcomeMessage" defaultValue={ceremony.welcome_message ?? ""} maxLength={400} {...fieldAria(state, "welcomeMessage")} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Edition" htmlFor="edition" error={fieldError(state, "edition")} hint={locked ? "Fixed after locking." : undefined}>
            <Input id="edition" name="edition" type="number" defaultValue={ceremony.edition} readOnly={locked} {...fieldAria(state, "edition")} />
          </Field>
          <Field label="Max participants" htmlFor="capacity" error={fieldError(state, "capacity")}>
            <Input id="capacity" name="capacity" type="number" min={2} max={20} defaultValue={ceremony.capacity} {...fieldAria(state, "capacity")} />
          </Field>
          <Field label="Min. submissions" htmlFor="minParticipants" error={fieldError(state, "minParticipants")}>
            <Input id="minParticipants" name="minParticipants" type="number" min={2} max={20} defaultValue={ceremony.min_participants} {...fieldAria(state, "minParticipants")} />
          </Field>
        </div>
      </section>

      <section className="panel space-y-5 p-6">
        <h2 className="font-display text-2xl">Format & schedule</h2>
        <Field label="Ceremony mode" htmlFor="mode">
          <Select id="mode" name="mode" defaultValue={ceremony.mode}>
            <option value="both">Live + self-paced</option>
            <option value="live">Live only</option>
            <option value="self_paced">Self-paced only</option>
          </Select>
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <DateTimeField name="submissionDeadline" label="Submission deadline" defaultValue={ceremony.submission_deadline} error={fieldError(state, "submissionDeadline")} />
          <DateTimeField name="scheduledAt" label="Ceremony date & time" defaultValue={ceremony.scheduled_at} error={fieldError(state, "scheduledAt")} />
        </div>
      </section>

      <section className="panel space-y-5 p-6">
        <h2 className="font-display text-2xl">Data & privacy</h2>
        <Checkbox id="allowSelfReported" name="allowSelfReported" defaultChecked={ceremony.allow_self_reported}
          label="Count participant-reported statistics (typed in or confirmed from screenshots) in awards. If off, only submissions you have reviewed and marked verified are used." />
        <Checkbox id="showProfiles" name="showProfiles" defaultChecked={ceremony.show_profiles}
          label="Let participants see each other's musical profiles (top artists and songs) after results are published." />
        <Checkbox id="showNominationsEarly" name="showNominationsEarly" defaultChecked={ceremony.show_nominations_early}
          label="Show nominations to participants before the ceremony (winners always stay hidden)." />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Results visibility" htmlFor="resultsVisibility" hint="Applies once results are published.">
            <Select id="resultsVisibility" name="resultsVisibility" defaultValue={ceremony.results_visibility}>
              <option value="link">Private link — only people with the results link</option>
              <option value="public">Public — anyone with the ceremony URL</option>
            </Select>
          </Field>
          <Field label="Old Soul cutoff year" htmlFor="oldSoulCutoffYear" error={fieldError(state, "oldSoulCutoffYear")} hint="Songs released before this count as “old”.">
            <Input id="oldSoulCutoffYear" name="oldSoulCutoffYear" type="number" min={1950} max={2030} defaultValue={ceremony.old_soul_cutoff_year} {...fieldAria(state, "oldSoulCutoffYear")} />
          </Field>
        </div>
      </section>
      <div className="flex justify-end">
        <Button type="submit" loading={pending}>Save settings</Button>
      </div>
    </form>
  );
}

export function DeleteCeremonyForm({ ceremony }: { ceremony: Ceremony }) {
  const [state, action, pending] = useActionState<FormState, FormData>(deleteCeremonyAction.bind(null, ceremony.id), null);
  return (
    <form action={action} className="panel space-y-4 border-danger/30 p-6">
      <h2 className="font-display text-2xl text-danger">Delete ceremony</h2>
      <p className="text-sm text-muted">Permanently deletes the ceremony, every participant, submission, nomination and award. This cannot be undone.</p>
      {state && !state.ok ? <Notice tone="error">{state.error}</Notice> : null}
      <Field label={<>Type <strong className="text-snow">{ceremony.name}</strong> to confirm</>} htmlFor="confirmName" error={fieldError(state, "confirmName")}>
        <Input id="confirmName" name="confirmName" autoComplete="off" {...fieldAria(state, "confirmName")} />
      </Field>
      <Button type="submit" variant="danger" loading={pending}>Delete permanently</Button>
    </form>
  );
}
