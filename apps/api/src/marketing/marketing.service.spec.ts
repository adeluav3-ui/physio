import { MarketingService } from "./marketing.service.js";

const physio = { id: "00000000-0000-4000-8000-000000000001", role: "PHYSIO" } as any;

function profile(over: Record<string, unknown> = {}) {
    return {
        userId: physio.id, licenceStatus: "VERIFIED", discipline: "PHYSIOTHERAPY", specialties: ["Back pain"],
        languages: ["English"], sessionTypes: ["VIDEO"], photoUrl: "https://x/p.jpg", photoConsentAt: new Date(),
        slug: "dr-ife", slugChangedAt: null, user: { name: "Dr Ife Adebayo" }, ...over,
    };
}

function make(p: Record<string, unknown> | null, extra: Record<string, unknown> = {}) {
    const prisma = {
        client: {
            physioProfile: {
                findUnique: jest.fn().mockImplementation(({ where }: any) => (where.userId ? Promise.resolve(p) : Promise.resolve(null))),
                update: jest.fn().mockResolvedValue({}),
            },
            ...extra,
        },
    };
    const audit = { record: jest.fn() };
    return { svc: new MarketingService(prisma as any, audit as any, {} as any), prisma };
}

describe("MarketingService", () => {
    it("refuses specialists who are not approved", async () => {
        const { svc } = make(profile({ licenceStatus: "UNVERIFIED" }));
        await expect(svc.getMine(physio)).rejects.toMatchObject({ response: { code: "NOT_APPROVED" } });
        await expect(svc.flyerData(physio)).rejects.toMatchObject({ response: { code: "NOT_APPROVED" } });
    });

    it("refuses flyer data without photo consent", async () => {
        const { svc } = make(profile({ photoConsentAt: null }));
        await expect(svc.flyerData(physio)).rejects.toMatchObject({ response: { code: "PHOTO_CONSENT_REQUIRED" } });
    });

    it("requires the consent box to save a photo", async () => {
        const { svc } = make(profile());
        await expect(svc.setPhoto(physio, { photoUrl: "https://x/a.jpg" })).rejects.toMatchObject({ response: { code: "PHOTO_CONSENT_REQUIRED" } });
        await expect(svc.setPhoto(physio, { photoUrl: "https://x/a.jpg", consent: true })).resolves.toBeDefined();
    });

    it("lets the slug change once, and never to a reserved word", async () => {
        await expect(make(profile({ slugChangedAt: new Date() })).svc.updateSlug(physio, "ife-physio"))
            .rejects.toMatchObject({ response: { code: "SLUG_LOCKED" } });
        await expect(make(profile()).svc.updateSlug(physio, "admin"))
            .rejects.toMatchObject({ response: { code: "SLUG_INVALID" } });
        const { svc, prisma } = make(profile());
        await expect(svc.updateSlug(physio, "Ife-Physio")).resolves.toEqual({ slug: "ife-physio", slugEditable: false });
        expect(prisma.client.physioProfile.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ slug: "ife-physio" }) }));
    });

    it("gives a default slug from the name", async () => {
        const { svc, prisma } = make(profile({ slug: null }), {
            linkVisit: { count: jest.fn().mockResolvedValue(0) },
            appointment: { count: jest.fn().mockResolvedValue(0), findMany: jest.fn().mockResolvedValue([]) },
            flyer: { findFirst: jest.fn().mockResolvedValue(null) },
        });
        const r = await svc.getMine(physio);
        expect(r.slug).toBe("dr-ife-adebayo");
        expect(prisma.client.physioProfile.update).toHaveBeenCalled();
    });
});
