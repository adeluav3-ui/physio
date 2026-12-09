import { SiteController } from "./site.controller.js";

function controllerWith(row: { landingFocus: string } | null) {
    const prisma = { client: { pilotSettings: { findUnique: jest.fn().mockResolvedValue(row) } } };
    return new SiteController(prisma as never);
}

describe("GET /site/landing", () => {
    it("returns the stored focus", async () => {
        await expect(controllerWith({ landingFocus: "patients" }).landing()).resolves.toEqual({ focus: "patients" });
    });

    it("falls back to specialists when no settings row exists", async () => {
        await expect(controllerWith(null).landing()).resolves.toEqual({ focus: "specialists" });
    });

    it("falls back to specialists when the stored value is not recognised", async () => {
        await expect(controllerWith({ landingFocus: "everyone" }).landing()).resolves.toEqual({ focus: "specialists" });
    });
});
