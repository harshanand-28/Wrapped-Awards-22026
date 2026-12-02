import type { ActionResult } from "@/lib/database/actions";

export type FormState = ActionResult<unknown> | null;

export function fieldError(state: FormState, field: string) {
  return state && !state.ok ? state.fieldErrors?.[field] : undefined;
}

export function fieldAria(state: FormState, field: string, id = field) {
  const err = fieldError(state, field);
  return { "aria-invalid": err ? true : undefined, "aria-describedby": err ? `${id}-error` : undefined } as const;
}
