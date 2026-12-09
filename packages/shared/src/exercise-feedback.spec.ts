import { describe, expect, it } from "vitest";
import { exerciseFeedbackCreateSchema, exerciseFeedbackUpdateSchema } from "./programs.js";

describe("exercise library feedback", () => {
    it("accepts feedback about one exercise or about the library in general", () => {
        expect(exerciseFeedbackCreateSchema.safeParse({ exerciseId: "8b1c6f5e-1f1a-4c5e-9d1b-1e2f3a4b5c6d", kind: "CORRECTION", message: "Dose is too high" }).success).toBe(true);
        expect(exerciseFeedbackCreateSchema.safeParse({ kind: "ADDITION", message: "Please add a seated calf raise" }).success).toBe(true);
    });

    it("rejects an empty message or an unknown type", () => {
        expect(exerciseFeedbackCreateSchema.safeParse({ kind: "CORRECTION", message: "   " }).success).toBe(false);
        expect(exerciseFeedbackCreateSchema.safeParse({ kind: "APPROVE", message: "Looks good to me" }).success).toBe(false);
    });

    it("only allows open or resolved as a status", () => {
        expect(exerciseFeedbackUpdateSchema.safeParse({ status: "RESOLVED", adminNote: "Fixed" }).success).toBe(true);
        expect(exerciseFeedbackUpdateSchema.safeParse({ status: "APPROVED" }).success).toBe(false);
    });
});
