import { frequencyLabel } from "@physio/shared";

/** An exercise as /programs/exercises returns it (the fields the plan screens use). */
export type LibExercise = {
    id: string;
    csvId?: string | null;
    name: string;
    region: string;
    joint?: string | null;
    purpose?: string | null;
    difficulty: number;
    videoUrl: string | null;
    cues: string;
    howTo?: string | null;
    instructions?: string | null;
    position?: string | null;
    precautions?: string | null;
    poseKey: string | null;
    poseData: unknown;
    clinicalReview: boolean;
};

/** Sets, reps, hold and a note: what the professional chooses for one exercise. */
export type Dose = { sets: number; reps: number; holdSeconds: number; frequency: string; notes: string };

/** One exercise in a plan that is being built (not yet saved, or being edited). */
export type PlanDraftItem = Dose & {
    /** Saved programme item id, when editing an existing programme. */
    itemId?: string | undefined;
    exerciseId: string;
    name: string;
};

export const DEFAULT_DOSE: Dose = { sets: 3, reps: 10, holdSeconds: 0, frequency: "Daily", notes: "" };

export function difficultyLabel(d: number): string {
    if (d <= 2) return "Beginner";
    if (d === 3) return "Intermediate";
    return "Advanced";
}

/** "3 sets × 10 reps · hold 5s" (frequency optional). */
export function doseLine(d: { sets: number | null; reps: number | null; holdSeconds?: number | null; frequency?: string | null }, withFrequency = false): string {
    const parts = [
        d.sets ? `${d.sets} set${d.sets === 1 ? "" : "s"}` : "",
        d.reps ? `${d.reps} rep${d.reps === 1 ? "" : "s"}` : "",
    ].filter(Boolean).join(" × ");
    return [parts, d.holdSeconds ? `hold ${d.holdSeconds}s` : "", withFrequency && d.frequency ? frequencyLabel(d.frequency) : ""]
        .filter(Boolean).join(" · ");
}

export function howToText(ex: LibExercise): string {
    return (ex.howTo || ex.instructions || ex.cues || "").trim();
}
