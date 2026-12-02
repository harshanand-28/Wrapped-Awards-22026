import { z } from "zod";
import { DATA_SOURCES } from "@/lib/awards/types";
import { GENRES, isCountryCode } from "@/lib/awards/vocabulary";

export const SUBMISSION_LIMITS = {
  maxArtists: 10,
  maxTracks: 10,
  maxMinutes: 525_600, // minutes in a year
  maxStreams: 50_000,
} as const;

const source = z.enum(DATA_SOURCES);
/** Clients may never claim an authorised source; only server integrations can set it. */
const clientSource = source.exclude(["authorised_source"]);

const text = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .regex(/^[^<>{}\u0000-\u001f]*$/, "Contains unsupported characters.");

const scalar = <T extends z.ZodTypeAny>(value: T) =>
  z.object({ value, source: clientSource, confidence: z.number().min(0).max(1).optional() }).optional();

export const artistInputSchema = z.object({
  name: text(120),
  source: clientSource,
  originCountry: z
    .string()
    .trim()
    .toUpperCase()
    .nullable()
    .optional()
    .transform((v) => v || null)
    .refine((v) => v === null || isCountryCode(v), "Unknown country code."),
  genres: z.array(z.enum(GENRES)).max(3, "Pick up to 3 genres.").default([]),
});

export const trackInputSchema = z.object({
  title: text(160),
  artist: text(120).optional().nullable(),
  source: clientSource,
  releaseYear: z.number().int().min(1900).max(2100).nullable().optional(),
  isBollywood: z.boolean().nullable().optional(),
});

export const submissionInputSchema = z
  .object({
    ceremonyId: z.string().uuid(),
    method: z.enum(["link", "screenshot", "manual"]),
    sourceUrl: z.string().url().max(300).nullable().optional(),
    wrappedYear: z.number().int().min(2015).max(2100),
    stats: z
      .object({
        listeningMinutes: scalar(z.number().int().min(1).max(SUBMISSION_LIMITS.maxMinutes)),
        artistPercentile: scalar(z.number().min(0.001).max(100)),
        topSongStreams: scalar(z.number().int().min(1).max(SUBMISSION_LIMITS.maxStreams)),
        topAlbum: scalar(text(160)),
      })
      .strict(),
    unavailableFields: z.array(z.enum(["listeningMinutes", "artistPercentile", "topSongStreams", "topAlbum", "topArtists", "topTracks"])).max(6).default([]),
    topArtists: z.array(artistInputSchema).max(SUBMISSION_LIMITS.maxArtists),
    topTracks: z.array(trackInputSchema).max(SUBMISSION_LIMITS.maxTracks),
    /** false = save draft, true = submit for the ceremony. */
    submit: z.boolean(),
    /** Required when submitting: the participant confirms values match their Wrapped. */
    confirmed: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.submit && !v.confirmed) ctx.addIssue({ code: "custom", path: ["confirmed"], message: "Please confirm your data before submitting." });
    if (v.method === "link" && !v.sourceUrl) ctx.addIssue({ code: "custom", path: ["sourceUrl"], message: "Add your share link or choose another method." });
    const artistKeys = new Set<string>();
    v.topArtists.forEach((a, i) => {
      const k = a.name.toLowerCase();
      if (artistKeys.has(k)) ctx.addIssue({ code: "custom", path: ["topArtists", i, "name"], message: "Listed twice." });
      artistKeys.add(k);
    });
    if (v.submit) {
      const hasAnything = v.topArtists.length || v.topTracks.length || Object.values(v.stats).some(Boolean);
      if (!hasAnything) ctx.addIssue({ code: "custom", path: ["topArtists"], message: "Add at least one artist, song or statistic." });
    }
  });

export type SubmissionInput = z.infer<typeof submissionInputSchema>;

/** Non-blocking plausibility checks surfaced to the host for review. */
export function submissionWarnings(v: SubmissionInput, edition: number): string[] {
  const w: string[] = [];
  if (v.wrappedYear !== edition) w.push(`Data is from Wrapped ${v.wrappedYear}, not ${edition} — statistics won't be compared.`);
  const minutes = v.stats.listeningMinutes?.value;
  if (minutes !== undefined && minutes > 200_000) w.push(`Unusually high listening minutes (${minutes.toLocaleString("en-US")}).`);
  const streams = v.stats.topSongStreams?.value;
  if (streams !== undefined && streams > 5_000) w.push(`Unusually high play count for one song (${streams.toLocaleString("en-US")}).`);
  if (streams !== undefined && minutes !== undefined && streams * 2 > minutes) w.push("Top-song plays look high relative to total minutes.");
  if (v.stats.topSongStreams && !v.topTracks.length) w.push("Top-song play count given without a top song.");
  if (v.stats.artistPercentile && !v.topArtists.length) w.push("Top-artist percentile given without a top artist.");
  const lowConfidence = Object.entries(v.stats).filter(([, s]) => s?.confidence !== undefined && s.confidence < 0.6).map(([k]) => k);
  if (lowConfidence.length) w.push(`Low OCR confidence for: ${lowConfidence.join(", ")}.`);
  return w;
}
