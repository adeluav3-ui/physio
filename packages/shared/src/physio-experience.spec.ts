import { describe, expect, it } from "vitest";
import { physioApplySchema, physioExperienceSchema } from "./auth.js";

const baseApply = {
    discipline: "PHYSIOTHERAPY",
    licenceNo: "MRTB-123",
    licenceDocUrl: "https://example.com/licence.pdf",
    photoUrl: "https://example.com/photo.jpg",
    specialties: ["Back"],
    bio: "Bio",
    serviceArea: "Lagos",
};

describe("physio experience validation", () => {
    it("accepts a professional who is not currently practising without a workplace", () => {
        expect(physioExperienceSchema.safeParse({ yearsOfExperience: 4, currentlyPracticing: false }).success).toBe(true);
    });

    it("requires workplace name and city/state when currently practising", () => {
        const r = physioExperienceSchema.safeParse({ yearsOfExperience: 4, currentlyPracticing: true, practiceName: " " });
        expect(r.success).toBe(false);
        const paths = r.success ? [] : r.error.issues.map(i => i.path.join("."));
        expect(paths).toEqual(expect.arrayContaining(["practiceName", "practiceLocation"]));
    });

    it("accepts a complete current practice", () => {
        expect(physioExperienceSchema.safeParse({
            yearsOfExperience: 0, currentlyPracticing: true, practiceName: "LUTH", practiceLocation: "Idi-Araba, Lagos",
        }).success).toBe(true);
    });

    it("rejects negative or fractional years", () => {
        expect(physioExperienceSchema.safeParse({ yearsOfExperience: -1, currentlyPracticing: false }).success).toBe(false);
        expect(physioExperienceSchema.safeParse({ yearsOfExperience: 2.5, currentlyPracticing: false }).success).toBe(false);
    });

    it("makes experience fields required on applications", () => {
        expect(physioApplySchema.safeParse(baseApply).success).toBe(false);
        expect(physioApplySchema.safeParse({ ...baseApply, yearsOfExperience: 6, currentlyPracticing: false }).success).toBe(true);
    });
});
