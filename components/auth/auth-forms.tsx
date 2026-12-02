"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/shared/button";
import { Field, Input } from "@/components/shared/field";
import { Notice } from "@/components/shared/notice";
import { loginAction, registerAction, requestPasswordResetAction, updatePasswordAction } from "@/lib/auth/actions";
import type { ActionResult } from "@/lib/database/actions";

type State = ActionResult<unknown> | null;

function errorFor(state: State, field: string) {
  return state && !state.ok ? state.fieldErrors?.[field] : undefined;
}

function aria(state: State, field: string) {
  const err = errorFor(state, field);
  return { "aria-invalid": err ? true : undefined, "aria-describedby": err ? `${field}-error` : undefined } as const;
}

function StatusNotice({ state }: { state: State }) {
  if (!state) return null;
  if (!state.ok) return <Notice tone="error">{state.error}</Notice>;
  return state.message ? <Notice tone="success">{state.message}</Notice> : null;
}

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<State, FormData>(loginAction, null);
  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={next ?? ""} />
      <StatusNotice state={state} />
      <Field label="Email" htmlFor="email" error={errorFor(state, "email")}>
        <Input id="email" name="email" type="email" autoComplete="email" required {...aria(state, "email")} />
      </Field>
      <Field label="Password" htmlFor="password" error={errorFor(state, "password")}>
        <Input id="password" name="password" type="password" autoComplete="current-password" required {...aria(state, "password")} />
      </Field>
      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-sm text-gold-light hover:underline">Forgot password?</Link>
      </div>
      <Button type="submit" className="w-full" loading={pending}>Sign in</Button>
    </form>
  );
}

export function RegisterForm({ next, upgrade }: { next?: string; upgrade?: boolean }) {
  const [state, action, pending] = useActionState<State, FormData>(registerAction, null);
  if (state?.ok) return <StatusNotice state={state} />;
  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={next ?? ""} />
      {upgrade ? (
        <Notice tone="info">You joined as a guest. Creating an account keeps your ceremonies, submissions and awards.</Notice>
      ) : null}
      <StatusNotice state={state} />
      <Field label="Your name" htmlFor="displayName" error={errorFor(state, "displayName")}>
        <Input id="displayName" name="displayName" autoComplete="nickname" maxLength={40} required {...aria(state, "displayName")} />
      </Field>
      <Field label="Email" htmlFor="email" error={errorFor(state, "email")}>
        <Input id="email" name="email" type="email" autoComplete="email" required {...aria(state, "email")} />
      </Field>
      <Field label="Password" htmlFor="password" error={errorFor(state, "password")} hint="At least 8 characters, with a letter and a number.">
        <Input id="password" name="password" type="password" autoComplete="new-password" required {...aria(state, "password")} />
      </Field>
      <Button type="submit" className="w-full" loading={pending}>Create account</Button>
      <p className="text-center text-xs text-faint">
        By continuing you agree to our <Link href="/terms" className="underline">Terms</Link> and <Link href="/privacy" className="underline">Privacy Policy</Link>.
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<State, FormData>(requestPasswordResetAction, null);
  if (state?.ok) return <StatusNotice state={state} />;
  return (
    <form action={action} className="space-y-5" noValidate>
      <StatusNotice state={state} />
      <Field label="Email" htmlFor="email" error={errorFor(state, "email")}>
        <Input id="email" name="email" type="email" autoComplete="email" required {...aria(state, "email")} />
      </Field>
      <Button type="submit" className="w-full" loading={pending}>Send reset link</Button>
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState<State, FormData>(updatePasswordAction, null);
  return (
    <form action={action} className="space-y-5" noValidate>
      <StatusNotice state={state} />
      <Field label="New password" htmlFor="password" error={errorFor(state, "password")} hint="At least 8 characters, with a letter and a number.">
        <Input id="password" name="password" type="password" autoComplete="new-password" required {...aria(state, "password")} />
      </Field>
      <Field label="Confirm password" htmlFor="confirm" error={errorFor(state, "confirm")}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required {...aria(state, "confirm")} />
      </Field>
      <Button type="submit" className="w-full" loading={pending}>Update password</Button>
    </form>
  );
}
