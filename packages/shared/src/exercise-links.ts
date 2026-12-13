import { z } from "zod";
import { idSchema } from "./common.js";
import { TRIAL_RATINGS } from "./sessions.js";

// ── Exercise links: exercises a specialist sends to one person by link and QR code ──

/** A link stops working after this many days at most. */
export const EXERCISE_LINK_MAX_DAYS = 30;
/** Durations offered when creating a link (days). */
export const EXERCISE_LINK_DURATIONS = [7, 14, 21, 30] as const;
/** The specialist is emailed after this many days with nothing marked done. */
export const EXERCISE_LINK_INACTIVE_DAYS = 2;
export const EXERCISE_LINK_MAX_ITEMS = 15;
/** Public page path: /ex/<token>. Specialist slugs need 3+ characters, so this cannot clash. */
export const EXERCISE_LINK_PATH = "/ex";

export function exerciseLinkDurationLabel(days: number): string {
    if (days === 30) return "1 month";
    if (days % 7 === 0) return `${days / 7} week${days === 7 ? "" : "s"}`;
    return `${days} day${days === 1 ? "" : "s"}`;
}

export const exerciseLinkItemSchema = z.object({
    exerciseId: idSchema,
    sets: z.number().int().min(1).max(20),
    reps: z.number().int().min(1).max(100),
    holdSeconds: z.number().int().min(0).max(300).default(0),
    frequency: z.string().trim().min(1).max(40),
    notes: z.string().trim().max(500).optional(),
});

export const exerciseLinkCreateSchema = z.object({
    label: z.string().trim().min(1, "Add who this is for").max(60),
    note: z.string().trim().max(500).optional(),
    durationDays: z.number().int().min(1).max(EXERCISE_LINK_MAX_DAYS),
    items: z.array(exerciseLinkItemSchema).min(1, "Add at least one exercise").max(EXERCISE_LINK_MAX_ITEMS),
});
export type ExerciseLinkCreateInput = z.infer<typeof exerciseLinkCreateSchema>;

export const exerciseLinkDoneSchema = z.object({
    itemId: idSchema,
    feel: z.enum(TRIAL_RATINGS).optional(),
    painScore: z.number().int().min(0).max(10).optional(),
});
export type ExerciseLinkDoneInput = z.infer<typeof exerciseLinkDoneSchema>;

/** Public tokens: 32 URL-safe characters (192 random bits). */
export const EXERCISE_LINK_TOKEN_PATTERN = /^[A-Za-z0-9_-]{32}$/;

/** "2026-12-13": the calendar day in Lagos, which is what a "done" counts against. */
export function lagosDay(d: Date = new Date()): string {
    return d.toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
}

export type ExerciseLinkState = "ACTIVE" | "ENDED" | "OFF";
export function exerciseLinkState(l: { revokedAt: Date | string | null; expiresAt: Date | string }, now: Date = new Date()): ExerciseLinkState {
    if (l.revokedAt) return "OFF";
    return new Date(l.expiresAt) <= now ? "ENDED" : "ACTIVE";
}
