import { z } from "zod";
import { idSchema } from "./common.js";
import { VideoProviderName } from "./enums.js";

export const sessionNoteSchema = z.object({
    appointmentId: idSchema,
    subjective: z.string(),
    objective: z.string(),
    assessment: z.string(),
    plan: z.string(),
    outcomeMeasures: z.record(z.number()).default({}),
});
export type SessionNoteInput = z.infer<typeof sessionNoteSchema>;

export const videoSessionSchema = z.object({
    id: idSchema,
    appointmentId: idSchema,
    provider: VideoProviderName,
    roomId: z.string(),
    startedAt: z.string().datetime().nullable(),
    endedAt: z.string().datetime().nullable(),
});
export type VideoSession = z.infer<typeof videoSessionSchema>;

// ── "Try first": exercises sent to the patient during a live session ────────

export const EXERCISE_TRIAL_STATUSES = ["SENT", "OPENED", "DONE", "CANCELLED"] as const;
export type ExerciseTrialStatus = (typeof EXERCISE_TRIAL_STATUSES)[number];

/** Stored values; "okay" is shown as "Some discomfort". */
export const TRIAL_RATINGS = ["easy", "okay", "painful"] as const;
export type TrialRating = (typeof TRIAL_RATINGS)[number];
export const TRIAL_RATING_LABELS: Record<TrialRating, { label: string; sub: string }> = {
    easy: { label: "Easy", sub: "No problem at all" },
    okay: { label: "Some discomfort", sub: "I could do it, but felt something" },
    painful: { label: "Painful", sub: "I had to stop" },
};

export const exerciseTrialCreateSchema = z.object({
    exerciseId: idSchema,
    sets: z.number().int().min(1).max(20).optional(),
    reps: z.number().int().min(1).max(100).optional(),
    holdSeconds: z.number().int().min(0).max(300).optional(),
    note: z.string().trim().max(500).optional(),
});
export type ExerciseTrialCreateInput = z.infer<typeof exerciseTrialCreateSchema>;

export const exerciseTrialFeedbackSchema = z.object({
    rating: z.enum(TRIAL_RATINGS),
    painScore: z.number().int().min(0).max(10).optional(),
    comment: z.string().trim().max(1000).optional(),
});
export type ExerciseTrialFeedbackInput = z.infer<typeof exerciseTrialFeedbackSchema>;
