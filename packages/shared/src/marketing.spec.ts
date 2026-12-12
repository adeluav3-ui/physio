import { describe, expect, it } from "vitest";
import { firstNameInitial, parseReferral, slugFromName, slugSchema, REFERRAL_ATTRIBUTION_DAYS } from "./marketing.js";

describe("marketing helpers", () => {
    it("builds a slug from a name", () => {
        expect(slugFromName("Dr. Ife Adebayo")).toBe("dr-ife-adebayo");
        expect(slugFromName("Tọ́lá  Ọ̀ṣun")).toBe("tola-osun");
        expect(slugFromName("A")).toBe("specialist-a");
    });
    it("rejects reserved and malformed slugs", () => {
        expect(slugSchema.safeParse("admin").success).toBe(false);
        expect(slugSchema.safeParse("ab").success).toBe(false);
        expect(slugSchema.safeParse("dr--ife").success).toBe(false);
        expect(slugSchema.safeParse("-dr-ife").success).toBe(false);
        expect(slugSchema.safeParse("Dr-Ife").data).toBe("dr-ife");
    });
    it("parses referral cookies inside the window only", () => {
        const id = "00000000-0000-4000-8000-000000000001";
        const now = Date.now();
        expect(parseReferral(`${id}.${now - 1000}`, now)?.physioId).toBe(id);
        expect(parseReferral(`${id}.${now - (REFERRAL_ATTRIBUTION_DAYS + 1) * 86_400_000}`, now)).toBeNull();
        expect(parseReferral("garbage", now)).toBeNull();
    });
    it("shows first name and initial only", () => {
        expect(firstNameInitial("Adaeze Ngozi Okafor")).toBe("Adaeze O.");
        expect(firstNameInitial("Tunde")).toBe("Tunde");
    });
});
