import { ExerciseLinksService } from "./exercise-links.service.js";

const physio = { id: "00000000-0000-4000-8000-000000000001", role: "PHYSIO" } as any;
const TOKEN = "A".repeat(32);
const NOW = new Date("2026-12-13T10:00:00.000Z");
const DAY = 24 * 3600 * 1000;

function link(over: Record<string, unknown> = {}) {
    return {
        id: "link-1", token: TOKEN, physioId: physio.id, label: "Mrs Ade's mum", note: "Gently", durationDays: 14,
        expiresAt: new Date(NOW.getTime() + 7 * DAY), revokedAt: null, openedAt: null, lastActivityAt: null,
        inactivityEmailedAt: null, createdAt: new Date(NOW.getTime() - 7 * DAY), ...over,
    };
}

function make(opts: { verified?: boolean; link?: any; links?: any[]; item?: any; exercises?: any[] } = {}) {
    const prisma = {
        client: {
            physioProfile: {
                findUnique: jest.fn().mockResolvedValue({
                    userId: physio.id, licenceStatus: opts.verified === false ? "UNVERIFIED" : "VERIFIED",
                    discipline: "PHYSIOTHERAPY", user: { name: "Tola Bello" },
                }),
            },
            exercise: { findMany: jest.fn().mockResolvedValue(opts.exercises ?? [{ id: "ex-1", poseKey: "HP-001", poseData: null }]) },
            exerciseLink: {
                create: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ id: "link-1", token: data.token, expiresAt: data.expiresAt })),
                findUnique: jest.fn().mockResolvedValue(opts.link ?? null),
                findMany: jest.fn().mockResolvedValue(opts.links ?? []),
                update: jest.fn().mockResolvedValue({}),
            },
            exerciseLinkItem: {
                findMany: jest.fn().mockResolvedValue([
                    { id: "item-1", sets: 2, reps: 10, holdSeconds: 0, frequency: "Once a day", notes: null, exercise: { name: "Bridge" }, logs: [{ day: new Date("2026-12-13T00:00:00.000Z") }] },
                    { id: "item-2", sets: 3, reps: 8, holdSeconds: 5, frequency: "Twice a day", notes: null, exercise: { name: "Clam" }, logs: [{ day: new Date("2026-12-11T00:00:00.000Z") }] },
                ]),
                findUnique: jest.fn().mockResolvedValue(opts.item ?? { linkId: "link-1" }),
            },
            exerciseLinkLog: { upsert: jest.fn().mockResolvedValue({}), deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
        },
    };
    const audit = { record: jest.fn() };
    const mail = { sendRaw: jest.fn().mockResolvedValue(undefined) };
    return { svc: new ExerciseLinksService(prisma as any, audit as any, mail as any), prisma, audit, mail };
}

const input = {
    label: "Mrs Ade's mum", durationDays: 14,
    items: [{ exerciseId: "ex-1", sets: 2, reps: 10, holdSeconds: 0, frequency: "Once a day" }],
};

describe("ExerciseLinksService", () => {
    it("only lets approved specialists create links", async () => {
        await expect(make({ verified: false }).svc.create(physio, input, NOW)).rejects.toMatchObject({ response: { code: "NOT_APPROVED" } });
        await expect(make().svc.create({ ...physio, role: "PATIENT" }, input, NOW)).rejects.toMatchObject({ response: { code: "FORBIDDEN" } });
    });

    it("refuses exercises that are not in the library", async () => {
        await expect(make({ exercises: [] }).svc.create(physio, input, NOW)).rejects.toMatchObject({ response: { code: "EXERCISE_NOT_FOUND" } });
    });

    it("refuses exercises without an animation", async () => {
        await expect(make({ exercises: [{ id: "ex-1", poseKey: "XX-999", poseData: null }] }).svc.create(physio, input, NOW))
            .rejects.toMatchObject({ response: { code: "EXERCISE_NOT_LIVE" } });
    });

    it("creates a link with an unguessable token that ends after the chosen days", async () => {
        const { svc, audit } = make();
        const out = await svc.create(physio, input, NOW);
        expect(out.token).toMatch(/^[A-Za-z0-9_-]{32}$/);
        expect(out.expiresAt.getTime()).toBe(NOW.getTime() + 14 * DAY);
        expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: "exercise_link.create", entityId: "link-1" }));
    });

    it("shows the public page without the specialist's label, and records the first open", async () => {
        const { svc, prisma } = make({ link: link() });
        const out: any = await svc.publicView(TOKEN, NOW);
        expect(out.state).toBe("ACTIVE");
        expect(JSON.stringify(out)).not.toContain("Mrs Ade");
        expect(out.from).toEqual({ name: "Tola Bello", discipline: "PHYSIOTHERAPY" });
        expect(out.items.map((i: any) => i.doneToday)).toEqual([true, false]);
        expect(out.daysActive).toBe(2);
        expect(prisma.client.exerciseLink.update).toHaveBeenCalledWith({ where: { id: "link-1" }, data: { openedAt: NOW } });
    });

    it("shows only who sent it once a link has ended or been switched off", async () => {
        const ended: any = await make({ link: link({ expiresAt: new Date(NOW.getTime() - 1) }) }).svc.publicView(TOKEN, NOW);
        expect(ended).toEqual({ state: "ENDED", from: expect.any(Object), expiresAt: expect.any(Date) });
        const off: any = await make({ link: link({ revokedAt: NOW }) }).svc.publicView(TOKEN, NOW);
        expect(off.state).toBe("OFF");
        expect(off.items).toBeUndefined();
    });

    it("rejects malformed and unknown tokens", async () => {
        await expect(make().svc.publicView("short", NOW)).rejects.toMatchObject({ response: { code: "NOT_FOUND" } });
        await expect(make({ link: null }).svc.publicView(TOKEN, NOW)).rejects.toMatchObject({ response: { code: "NOT_FOUND" } });
    });

    it("marks an exercise done for today and records the activity", async () => {
        const { svc, prisma } = make({ link: link() });
        await svc.markDone(TOKEN, { itemId: "item-1", feel: "easy", painScore: 2 }, NOW);
        const day = new Date("2026-12-13T00:00:00.000Z");
        expect(prisma.client.exerciseLinkLog.upsert).toHaveBeenCalledWith({
            where: { itemId_day: { itemId: "item-1", day } },
            create: { itemId: "item-1", day, feel: "easy", painScore: 2 },
            update: { feel: "easy", painScore: 2 },
        });
        expect(prisma.client.exerciseLink.update).toHaveBeenCalledWith({ where: { id: "link-1" }, data: { lastActivityAt: NOW } });
    });

    it("refuses done on ended, switched-off links and on another link's exercise", async () => {
        await expect(make({ link: link({ expiresAt: new Date(NOW.getTime() - 1) }) }).svc.markDone(TOKEN, { itemId: "item-1" }, NOW))
            .rejects.toMatchObject({ response: { code: "LINK_ENDED" } });
        await expect(make({ link: link({ revokedAt: NOW }) }).svc.markDone(TOKEN, { itemId: "item-1" }, NOW))
            .rejects.toMatchObject({ response: { code: "LINK_OFF" } });
        await expect(make({ link: link(), item: { linkId: "other" } }).svc.markDone(TOKEN, { itemId: "item-9" }, NOW))
            .rejects.toMatchObject({ response: { code: "NOT_FOUND" } });
    });

    it("emails the specialist once per quiet spell", async () => {
        const physioUser = { physio: { user: { email: "tola@example.test", name: "Tola" } } };
        const quiet = link({ id: "quiet", lastActivityAt: new Date(NOW.getTime() - 3 * DAY), ...physioUser });
        const alreadyTold = link({ id: "told", lastActivityAt: new Date(NOW.getTime() - 3 * DAY), inactivityEmailedAt: new Date(NOW.getTime() - DAY), ...physioUser });
        const neverOpened = link({ id: "never", label: "<b>Bob</b>", ...physioUser });
        const { svc, mail, prisma } = make({ links: [quiet, alreadyTold, neverOpened] });
        await expect(svc.notifyInactive(NOW)).resolves.toBe(2);
        expect(mail.sendRaw).toHaveBeenCalledTimes(2);
        expect(mail.sendRaw.mock.calls[0][2]).toContain("has not marked any exercises done since");
        expect(mail.sendRaw.mock.calls[1][2]).toContain("has not opened");
        expect(mail.sendRaw.mock.calls[1][2]).toContain("&lt;b&gt;Bob");
        expect(mail.sendRaw.mock.calls[0][2]).toContain("/pro/share/quiet");
        expect(prisma.client.exerciseLink.update).toHaveBeenCalledWith({ where: { id: "quiet" }, data: { inactivityEmailedAt: NOW } });
        const where = prisma.client.exerciseLink.findMany.mock.calls[0][0].where;
        expect(where.revokedAt).toBeNull();
        expect(where.OR[0].lastActivityAt.lte.getTime()).toBe(NOW.getTime() - 2 * DAY);
    });
});
