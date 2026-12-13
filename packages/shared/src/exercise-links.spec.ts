import { describe, expect, it } from "vitest";
import { exerciseLinkCreateSchema, exerciseLinkDurationLabel, exerciseLinkState, lagosDay } from "./exercise-links.js";

const item = { exerciseId: "00000000-0000-4000-8000-000000000001", sets: 3, reps: 10, frequency: "Daily" };

describe("exercise links", () => {
    it("caps the duration at 30 days and needs an exercise", () => {
        expect(exerciseLinkCreateSchema.safeParse({ label: "Mum", durationDays: 30, items: [item] }).success).toBe(true);
        expect(exerciseLinkCreateSchema.safeParse({ label: "Mum", durationDays: 31, items: [item] }).success).toBe(false);
        expect(exerciseLinkCreateSchema.safeParse({ label: "Mum", durationDays: 7, items: [] }).success).toBe(false);
        expect(exerciseLinkCreateSchema.safeParse({ label: " ", durationDays: 7, items: [item] }).success).toBe(false);
    });
    it("labels durations", () => {
        expect(exerciseLinkDurationLabel(7)).toBe("1 week");
        expect(exerciseLinkDurationLabel(14)).toBe("2 weeks");
        expect(exerciseLinkDurationLabel(30)).toBe("1 month");
    });
    it("counts days in Lagos time", () => {
        // 23:30 UTC on 12 Dec is 00:30 on 13 Dec in Lagos (UTC+1).
        expect(lagosDay(new Date("2026-12-12T23:30:00Z"))).toBe("2026-12-13");
    });
    it("reports the link state", () => {
        const now = new Date("2026-12-13T12:00:00Z");
        expect(exerciseLinkState({ revokedAt: null, expiresAt: "2026-12-20T00:00:00Z" }, now)).toBe("ACTIVE");
        expect(exerciseLinkState({ revokedAt: null, expiresAt: "2026-12-13T00:00:00Z" }, now)).toBe("ENDED");
        expect(exerciseLinkState({ revokedAt: "2026-12-12T00:00:00Z", expiresAt: "2026-12-20T00:00:00Z" }, now)).toBe("OFF");
    });
});
