import { ConflictException, UnauthorizedException } from "@nestjs/common";
import { AuthService } from "./auth.service.js";

function makeMailService() {
    return { sendEmailVerification: jest.fn().mockResolvedValue(undefined) };
}

function makeTokenService() {
    return {
        create: jest.fn().mockResolvedValue("tok-abc"),
        createOtp: jest.fn().mockResolvedValue("123456"),
    };
}

function makePrisma(opts: { userExists?: boolean } = {}) {
    return {
        client: {
            user: {
                findUnique: jest.fn().mockResolvedValue(opts.userExists ? { id: "u1" } : null),
                create: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({
                    id: "u1",
                    email: data.email,
                    name: data.name,
                    role: data.role,
                })),
            },
        },
    };
}

function buildService(prisma: any) {
    const jwt = { signAsync: jest.fn() };
    const tokens = makeTokenService();
    const mail = makeMailService();
    return new AuthService(prisma as any, jwt as any, tokens as any, mail as any);
}

const base = { email: "a@test.com", password: "Password1!", name: "Alice" };

// Sign-up creates a patient account, or a professional account when the person
// signs up as a professional. It never creates an admin, whatever the input says.
describe("AuthService.signUp roles", () => {
    it("creates a PATIENT account with a patient profile by default", async () => {
        const prisma = makePrisma();
        await buildService(prisma).signUp(base);
        const { data } = prisma.client.user.create.mock.calls[0][0];
        expect(data.role).toBe("PATIENT");
        expect(data.patientProfile).toEqual({ create: {} });
    });

    it("creates a PHYSIO account, without a patient profile, when signing up as a professional", async () => {
        const prisma = makePrisma();
        await buildService(prisma).signUp({ ...base, isPro: true });
        const { data } = prisma.client.user.create.mock.calls[0][0];
        expect(data.role).toBe("PHYSIO");
        expect(data.patientProfile).toBeUndefined();
    });

    it("starts every new account as PENDING until the email is verified", async () => {
        for (const input of [base, { ...base, isPro: true }]) {
            const prisma = makePrisma();
            await buildService(prisma).signUp(input);
            expect(prisma.client.user.create.mock.calls[0][0].data.status).toBe("PENDING");
        }
    });

    it("never creates an ADMIN account, even if a role is smuggled into the input", async () => {
        for (const input of [
            { ...base, role: "ADMIN" },
            { ...base, isPro: true, role: "ADMIN" },
        ]) {
            const prisma = makePrisma();
            await buildService(prisma).signUp(input as any);
            expect(prisma.client.user.create.mock.calls[0][0].data.role).not.toBe("ADMIN");
        }
    });

    it("throws ConflictException when email is already taken", async () => {
        const prisma = makePrisma({ userExists: true });
        await expect(buildService(prisma).signUp(base)).rejects.toBeInstanceOf(ConflictException);
        expect(prisma.client.user.create).not.toHaveBeenCalled();
    });

    it("emails a verification code after signup", async () => {
        const prisma = makePrisma();
        const tokens = makeTokenService();
        const mail = makeMailService();
        const svc = new AuthService(prisma as any, { signAsync: jest.fn() } as any, tokens as any, mail as any);
        await svc.signUp(base);
        expect(tokens.createOtp).toHaveBeenCalledWith("u1", "verify_email", 10);
        expect(mail.sendEmailVerification).toHaveBeenCalledWith("a@test.com", "Alice", "123456");
    });
});

describe("AuthService.getSession status guard", () => {
    function makeSessionPrisma(user: object | null) {
        return {
            client: {
                user: { findUnique: jest.fn().mockResolvedValue(user) },
            },
        };
    }

    it("throws 401 for a SUSPENDED user", async () => {
        const prisma = makeSessionPrisma({
            id: "u1", email: "a@test.com", name: "Alice",
            role: "PATIENT", status: "SUSPENDED",
            emailVerifiedAt: new Date(), phone: null,
        });
        const svc = buildService(prisma);
        await expect(svc.getSession("u1")).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it("throws 401 for a PENDING user (not yet verified)", async () => {
        const prisma = makeSessionPrisma({
            id: "u1", email: "a@test.com", name: "Alice",
            role: "PATIENT", status: "PENDING",
            emailVerifiedAt: null, phone: null,
        });
        const svc = buildService(prisma);
        await expect(svc.getSession("u1")).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it("returns the user when status is ACTIVE", async () => {
        const prisma = makeSessionPrisma({
            id: "u1", email: "a@test.com", name: "Alice",
            role: "PATIENT", status: "ACTIVE",
            emailVerifiedAt: new Date(), phone: null,
        });
        const svc = buildService(prisma);
        const result = await svc.getSession("u1");
        expect(result.status).toBe("ACTIVE");
    });

    it("reflects a DB role change on the next call with the same userId", async () => {
        const findUnique = jest.fn()
            .mockResolvedValueOnce({
                id: "u1", email: "p@test.com", name: "Physio",
                role: "PATIENT", status: "ACTIVE",
                emailVerifiedAt: new Date(), phone: null,
            })
            .mockResolvedValueOnce({
                id: "u1", email: "p@test.com", name: "Physio",
                role: "PHYSIO", status: "ACTIVE",
                emailVerifiedAt: new Date(), phone: null,
            });
        const prisma = { client: { user: { findUnique } } };
        const svc = buildService(prisma as any);

        const before = await svc.getSession("u1");
        expect(before.role).toBe("PATIENT");

        const after = await svc.getSession("u1");
        expect(after.role).toBe("PHYSIO");
    });
});
