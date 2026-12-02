"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/shared/button";
import { Checkbox, Field, Input } from "@/components/shared/field";
import { Notice } from "@/components/shared/notice";
import { fieldAria, fieldError, type FormState } from "@/components/dashboard/form-helpers";
import { joinCeremonyAction } from "@/lib/ceremony/join-actions";

export function JoinForm({ token, personal, defaultName }: { token: string; personal: boolean; defaultName?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(joinCeremonyAction, null);
  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="token" value={token} />
      {state && !state.ok ? <Notice tone="error">{state.error}</Notice> : null}
      {personal ? (
        <p className="text-sm text-muted">This is a personal link from your host. It reconnects this device to your place in the ceremony and works once.</p>
      ) : (
        <>
          <Field label="Your display name" htmlFor="displayName" error={fieldError(state, "displayName")} hint="This is how you'll appear on stage.">
            <Input id="displayName" name="displayName" defaultValue={defaultName} maxLength={40} autoComplete="nickname" required {...fieldAria(state, "displayName")} />
          </Field>
          <div>
            <Checkbox
              id="consent"
              name="consent"
              label={
                <>
                  I agree that the music statistics I submit will be processed to calculate awards and shown to this ceremony&apos;s host and,
                  once revealed, to its participants. I can leave and delete my data at any time.{" "}
                  <Link href="/privacy" className="text-gold-light underline" target="_blank">Privacy details</Link>
                </>
              }
              aria-invalid={fieldError(state, "consent") ? true : undefined}
            />
            {fieldError(state, "consent") ? <p role="alert" className="mt-1.5 text-sm text-danger">{fieldError(state, "consent")}</p> : null}
          </div>
        </>
      )}
      <Button type="submit" className="w-full" size="lg" loading={pending}>{personal ? "Reconnect" : "Join the ceremony"}</Button>
      {!personal ? <p className="text-center text-xs text-faint">No account needed. You can create one later to keep your awards.</p> : null}
    </form>
  );
}
