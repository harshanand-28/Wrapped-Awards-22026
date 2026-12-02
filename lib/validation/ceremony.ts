import { z } from "zod";
import { displayNameSchema } from "./auth";

const optionalIso = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .refine((v) => v === null || !Number.isNaN(Date.parse(v)), "Enter a valid date and time.")
  .nullable()
  .optional()
  .transform((v) => v ?? null);

/** HTML checkboxes are absent from FormData when unchecked, so the key must be optional. */
const checkbox = z.string().optional().transform((v) => v === "on" || v === "true");

const baseFields = {
  name: z.string().trim().min(3, "Use at least 3 characters.").max(80, "Keep it under 80 characters."),
  description: z.string().trim().max(280, "Keep it under 280 characters.").optional().transform((v) => v || null),
  edition: z.coerce.number().int().min(2015).max(2100).default(2026),
  mode: z.enum(["live", "self_paced", "both"], { message: "Choose a ceremony mode." }),
  capacity: z.coerce.number().int().min(2, "At least 2 participants.").max(20, "At most 20 participants."),
  minParticipants: z.coerce.number().int().min(2, "At least 2.").max(20).default(2),
  scheduledAt: optionalIso,
  submissionDeadline: optionalIso,
};

function checkCrossFields(v: { capacity: number; minParticipants: number; scheduledAt: string | null; submissionDeadline: string | null }, ctx: z.RefinementCtx) {
  if (v.minParticipants > v.capacity) ctx.addIssue({ code: "custom", path: ["minParticipants"], message: "Minimum can't exceed the capacity." });
  if (v.scheduledAt && v.submissionDeadline && Date.parse(v.submissionDeadline) > Date.parse(v.scheduledAt)) {
    ctx.addIssue({ code: "custom", path: ["submissionDeadline"], message: "The deadline should be before the ceremony." });
  }
}

export const createCeremonySchema = z
  .object({
    ...baseFields,
    hostParticipates: checkbox,
    hostDisplayName: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    checkCrossFields(v, ctx);
    if (v.hostParticipates) {
      const r = displayNameSchema.safeParse(v.hostDisplayName ?? "");
      if (!r.success) ctx.addIssue({ code: "custom", path: ["hostDisplayName"], message: r.error.issues[0].message });
    }
  });

export const ceremonySettingsSchema = z
  .object({
    ...baseFields,
    welcomeMessage: z.string().trim().max(400, "Keep it under 400 characters.").optional().transform((v) => v || null),
    resultsVisibility: z.enum(["link", "public"]),
    showProfiles: checkbox,
    showNominationsEarly: checkbox,
    allowSelfReported: checkbox,
    oldSoulCutoffYear: z.coerce.number().int().min(1950, "1950 or later.").max(2030, "2030 or earlier."),
  })
  .superRefine(checkCrossFields);

export const joinSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{32,64}$/, "This invitation link is not valid."),
  displayName: displayNameSchema,
  consent: z.literal("on", { message: "Please agree to continue." }),
});
