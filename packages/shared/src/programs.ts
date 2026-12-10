import { z } from "zod";
import { idSchema } from "./common.js";
import { youTubeVideoInputSchema } from "./video.js";

export const exerciseSchema = z.object({
    id: idSchema,
    csvId: z.string().nullable(),
    name: z.string(),
    category: z.string(),
    region: z.string(),
    joint: z.string().nullable(),
    purpose: z.string().nullable(),
    goal: z.string().nullable(),
    conditions: z.string().nullable(),
    position: z.string().nullable(),
    howTo: z.string().nullable(),
    dose: z.string().nullable(),
    progression: z.string().nullable(),
    precautions: z.string().nullable(),
    equipment: z.string().nullable(),
    videoStatus: z.string().nullable(),
    poseKey: z.string().nullable(),
    /** YouTube video ID (see youTubeId in video.ts). */
    videoUrl: z.string().nullable(),
    instructions: z.string().nullable(),
    cues: z.string(),
    contraindications: z.string().nullable(),
    difficulty: z.number().int().min(1).max(5),
    defaultSets: z.number().int().min(1).max(20),
    defaultReps: z.number().int().min(1).max(100),
    defaultHoldSeconds: z.number().int().min(0).max(300),
    clinicalReview: z.boolean(),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
});
export type Exercise = z.infer<typeof exerciseSchema>;

export const exerciseUpsertSchema = z.object({
    name: z.string(),
    category: z.string().default("General"),
    region: z.string(),
    joint: z.string().optional(),
    purpose: z.string().optional(),
    goal: z.string().optional(),
    conditions: z.string().optional(),
    position: z.string().optional(),
    howTo: z.string().optional(),
    dose: z.string().optional(),
    progression: z.string().optional(),
    precautions: z.string().optional(),
    equipment: z.string().optional(),
    videoStatus: z.string().optional(),
    poseKey: z.string().optional(),
    /** YouTube link or ID, stored as the ID; "" or null removes the video. */
    videoUrl: youTubeVideoInputSchema.optional(),
    instructions: z.string().optional(),
    cues: z.string().default(""),
    contraindications: z.string().optional(),
    difficulty: z.number().int().min(1).max(5).default(1),
    defaultSets: z.number().int().min(1).max(20).default(3),
    defaultReps: z.number().int().min(1).max(100).default(10),
    defaultHoldSeconds: z.number().int().min(0).max(300).default(0),
    clinicalReview: z.boolean().default(false),
});
export type ExerciseUpsertInput = z.infer<typeof exerciseUpsertSchema>;

export const programItemInputSchema = z.object({
    exerciseId: idSchema,
    sets: z.number().int().min(0).max(20),
    reps: z.number().int().min(0).max(100),
    holdSeconds: z.number().int().min(0).max(300).default(0),
    frequency: z.string(),
    notes: z.string().optional(),
});

/** How often a programme exercise is done. Stored as the label itself. */
export const FREQUENCY_OPTIONS = ["Daily", "Twice daily", "Every other day", "3× / week", "2× / week", "Weekly"] as const;

const LEGACY_FREQUENCY: Record<string, string> = {
    DAILY: "Daily",
    TWICE_DAILY: "Twice daily",
    ALTERNATE_DAYS: "Every other day",
    THREE_TIMES_WEEKLY: "3× / week",
    WEEKLY: "Weekly",
    "3×/week": "3× / week",
    "2×/week": "2× / week",
};

/** A readable frequency, also for older items saved as codes such as "TWICE_DAILY". */
export const frequencyLabel = (f: string | null | undefined): string => {
    if (!f) return "";
    const known = LEGACY_FREQUENCY[f] ?? LEGACY_FREQUENCY[f.toUpperCase()];
    if (known) return known;
    return FREQUENCY_OPTIONS.find(o => o.toLowerCase() === f.trim().toLowerCase()) ?? f;
};

/** Changing the dose of an exercise already in a programme. Send only what changes. */
export const programItemUpdateSchema = z.object({
    sets: z.number().int().min(1).max(20).optional(),
    reps: z.number().int().min(1).max(100).optional(),
    holdSeconds: z.number().int().min(0).max(300).optional(),
    frequency: z.string().trim().min(1).max(40).optional(),
    notes: z.string().trim().max(500).nullable().optional(),
}).refine(v => Object.values(v).some(x => x !== undefined), { message: "Nothing to change" });
export type ProgramItemUpdateInput = z.infer<typeof programItemUpdateSchema>;

export const programCreateSchema = z.object({
    patientId: idSchema,
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime().optional(),
    items: z.array(programItemInputSchema).min(1),
});
export type ProgramCreateInput = z.infer<typeof programCreateSchema>;

export const exerciseLogSchema = z.object({
    programItemId: idSchema,
    date: z.string().date(),
    completed: z.boolean(),
    painAfter: z.number().int().min(0).max(10).optional(),
    notes: z.string().optional(),
});
export type ExerciseLogInput = z.infer<typeof exerciseLogSchema>;
// ── Exercise library feedback ──────────────────────────────────────────────
// Professionals view the library read-only and send corrections, observations or
// suggestions to the admin, who decides what changes.
export const EXERCISE_FEEDBACK_KINDS = ["CORRECTION", "OBSERVATION", "ADDITION", "OTHER"] as const;
export type ExerciseFeedbackKind = (typeof EXERCISE_FEEDBACK_KINDS)[number];

export const exerciseFeedbackCreateSchema = z.object({
    exerciseId: idSchema.optional(),
    kind: z.enum(EXERCISE_FEEDBACK_KINDS),
    message: z.string().trim().min(5, "Please describe it in a few words").max(4000),
});
export type ExerciseFeedbackCreateInput = z.infer<typeof exerciseFeedbackCreateSchema>;

export const exerciseFeedbackUpdateSchema = z.object({
    status: z.enum(["OPEN", "RESOLVED"]),
    adminNote: z.string().trim().max(4000).optional(),
});
export type ExerciseFeedbackUpdateInput = z.infer<typeof exerciseFeedbackUpdateSchema>;
