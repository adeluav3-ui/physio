import {
    BadRequestException,
    ForbiddenException,
    Injectable,
    NotFoundException,
} from "@nestjs/common";
import type { PhysioApplyInput, SessionUser } from "@physio/shared";
import { physioExperienceSchema } from "@physio/shared";
import { PrismaService } from "../prisma/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import { escapeHtml, MailService } from "../mail/mail.service.js";

@Injectable()
export class PhysioService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly audit: AuditService,
        private readonly mail: MailService,
    ) { }

    private static toPublic(p: {
        userId: string;
        discipline: string;
        specialties: string[];
        bio: string;
        rateKobo: number;
        serviceArea: string;
        verifiedAt: Date | null;
        photoUrl: string | null;
        languages: string[];
        sessionTypes: string[];
        pilotParticipant: boolean;
        yearsOfExperience: number | null;
        updatedAt: Date;
        user: { id: string; name: string };
    }) {
        return {
            userId: p.userId,
            discipline: p.discipline,
            specialties: p.specialties,
            bio: p.bio,
            rateKobo: p.rateKobo,
            serviceArea: p.serviceArea,
            verified: p.verifiedAt !== null,
            photoUrl: p.photoUrl,
            languages: p.languages,
            sessionTypes: p.sessionTypes,
            pilotParticipant: p.pilotParticipant,
            yearsOfExperience: p.yearsOfExperience,
            // When the public profile last changed: the sitemap's lastModified.
            updatedAt: p.updatedAt,
            user: { id: p.user.id, name: p.user.name },
        };
    }

    private static experienceData(input: {
        yearsOfExperience: number;
        currentlyPracticing: boolean;
        practiceName?: string | undefined;
        practiceLocation?: string | undefined;
    }) {
        return {
            yearsOfExperience: input.yearsOfExperience,
            currentlyPracticing: input.currentlyPracticing,
            practiceName: input.currentlyPracticing ? input.practiceName?.trim() || null : null,
            practiceLocation: input.currentlyPracticing ? input.practiceLocation?.trim() || null : null,
        };
    }

    async listPublic(filters?: {
        discipline?: string;
        language?: string;
        mode?: string;
        maxRateKobo?: number;
        specialtyKeyword?: string;
    }) {
        type Where = NonNullable<Parameters<typeof this.prisma.client.physioProfile.findMany>[0]>["where"];
        const where: Where = {
            licenceStatus: "VERIFIED",
            acceptingPatients: true,
        };
        if (filters?.discipline) where!.discipline = filters.discipline as import("@physio/db").Discipline;
        if (filters?.maxRateKobo) where!.rateKobo = { lte: filters.maxRateKobo };
        if (filters?.language) (where as any).languages = { has: filters.language };
        if (filters?.mode) (where as any).sessionTypes = { has: filters.mode };

        const rows = await this.prisma.client.physioProfile.findMany({
            where,
            select: {
                userId: true,
                discipline: true,
                specialties: true,
                bio: true,
                rateKobo: true,
                serviceArea: true,
                verifiedAt: true,
                photoUrl: true,
                languages: true,
                sessionTypes: true,
                sessionMinutes: true,
                pilotParticipant: true,
                yearsOfExperience: true,
                updatedAt: true,
                user: { select: { id: true, name: true } },
            },
            orderBy: { createdAt: "desc" },
        });

        let list = rows;

        // keyword match against specialties
        if (filters?.specialtyKeyword) {
            const kw = filters.specialtyKeyword.toLowerCase();
            list = list.sort((a, b) => {
                const aMatch = a.specialties.some((s) => s.toLowerCase().includes(kw)) ? 0 : 1;
                const bMatch = b.specialties.some((s) => s.toLowerCase().includes(kw)) ? 0 : 1;
                return aMatch - bMatch;
            });
        }

        return list.map(PhysioService.toPublic);
    }

    async getPublic(userId: string) {
        const p = await this.prisma.client.physioProfile.findUnique({
            where: { userId },
            select: {
                userId: true,
                licenceStatus: true,
                discipline: true,
                specialties: true,
                bio: true,
                rateKobo: true,
                serviceArea: true,
                verifiedAt: true,
                photoUrl: true,
                languages: true,
                sessionTypes: true,
                pilotParticipant: true,
                yearsOfExperience: true,
                updatedAt: true,
                user: { select: { id: true, name: true } },
            },
        });
        if (!p || p.licenceStatus !== "VERIFIED") {
            throw new NotFoundException({ code: "NOT_FOUND", message: "Physio not found" });
        }
        return PhysioService.toPublic(p);
    }

    async getMyApplicationStatus(user: SessionUser) {
        const p = await this.prisma.client.physioProfile.findUnique({
            where: { userId: user.id },
            select: { licenceStatus: true },
        });
        if (!p) throw new NotFoundException({ code: "NO_PROFILE", message: "No application found" });
        return p;
    }

    async apply(user: SessionUser, input: PhysioApplyInput) {
        if (user.role !== "PATIENT" && user.role !== "PHYSIO") {
            throw new ForbiddenException({
                code: "FORBIDDEN",
                message: "Only patients or physios can apply",
            });
        }

        const existing = await this.prisma.client.physioProfile.findUnique({
            where: { userId: user.id },
        });

        // Allow re-application only if the previous one was rejected
        if (existing && existing.licenceStatus !== "REJECTED") {
            throw new BadRequestException({
                code: "ALREADY_APPLIED",
                message: "You already have an application",
            });
        }

        // Prevent same MRTB number being registered under a different account
        const duplicateLicence = await this.prisma.client.physioProfile.findFirst({
            where: { licenceNo: input.licenceNo, NOT: { userId: user.id } },
        });
        if (duplicateLicence) {
            throw new BadRequestException({
                code: "DUPLICATE_LICENCE",
                message: "This MRTB number is already registered. If this is yours, contact support.",
            });
        }

        // Prevent same NIN being registered under a different account (only when provided)
        if (input.ninNumber) {
            const duplicateNin = await this.prisma.client.physioProfile.findFirst({
                where: { ninNumber: input.ninNumber, NOT: { userId: user.id } },
            });
            if (duplicateNin) {
                throw new BadRequestException({
                    code: "DUPLICATE_NIN",
                    message: "This NIN is already registered. If this is your NIN, contact support.",
                });
            }
        }

        const profile = await this.prisma.client.$transaction(async (tx) => {
            if (user.role !== "PHYSIO") {
                await tx.user.update({ where: { id: user.id }, data: { role: "PHYSIO" } });
            }
            if (existing) {
                // Re-application after rejection — reset status and update credentials
                return tx.physioProfile.update({
                    where: { userId: user.id },
                    data: {
                        discipline: input.discipline,
                        licenceNo: input.licenceNo,
                        licenceDocUrl: input.licenceDocUrl,
                        certificateUrl: input.certificateUrl ?? null,
                        idType: input.idType ?? null,
                        ninNumber: input.ninNumber ?? null,
                        ninDocUrl: input.ninDocUrl ?? null,
                        photoUrl: input.photoUrl,
                        specialties: input.specialties,
                        bio: input.bio,
                        serviceArea: input.serviceArea,
                        ...PhysioService.experienceData(input),
                        licenceStatus: "UNVERIFIED",
                        rejectedAt: null,
                        rejectionReason: null,
                    },
                });
            }
            return tx.physioProfile.create({
                data: {
                    userId: user.id,
                    discipline: input.discipline,
                    licenceNo: input.licenceNo,
                    licenceDocUrl: input.licenceDocUrl,
                    certificateUrl: input.certificateUrl ?? null,
                    idType: input.idType ?? null,
                    ninNumber: input.ninNumber ?? null,
                    ninDocUrl: input.ninDocUrl ?? null,
                    photoUrl: input.photoUrl,
                    specialties: input.specialties,
                    bio: input.bio,
                    rateKobo: 0,
                    serviceArea: input.serviceArea,
                    ...PhysioService.experienceData(input),
                    licenceStatus: "UNVERIFIED",
                },
            });
        });

        await this.audit.record({
            actorId: user.id,
            action: "physio.apply",
            entity: "PhysioProfile",
            entityId: profile.userId,
        });

        // Confirm receipt, and say plainly that this is not an approval yet.
        const applicant = await this.prisma.client.user.findUnique({ where: { id: user.id }, select: { email: true, name: true } });
        if (applicant) void this.mail.sendApplicationReceived(applicant.email, applicant.name).catch(() => { /* non-fatal */ });

        return profile;
    }

    async listPending() {
        return this.prisma.client.physioProfile.findMany({
            where: { licenceStatus: "UNVERIFIED" },
            include: { user: { select: { id: true, name: true, email: true, createdAt: true } } },
            orderBy: { createdAt: "asc" },
        });
    }

    async findPendingById(userId: string) {
        const profile = await this.prisma.client.physioProfile.findUnique({
            where: { userId },
            include: { user: { select: { id: true, name: true, email: true, createdAt: true } } },
        });
        if (!profile || profile.licenceStatus !== "UNVERIFIED") {
            throw new NotFoundException({ code: "NOT_FOUND", message: "Pending application not found" });
        }
        return profile;
    }

    async getMe(user: SessionUser) {
        const p = await this.prisma.client.physioProfile.findUnique({
            where: { userId: user.id },
            select: {
                userId: true,
                licenceStatus: true,
                discipline: true,
                licensingBody: true,
                specialties: true,
                bio: true,
                rateKobo: true,
                serviceArea: true,
                verifiedAt: true,
                photoUrl: true,
                languages: true,
                sessionTypes: true,
                sessionMinutes: true,
                bufferMinutes: true,
                acceptingPatients: true,
                rejectionReason: true,
                yearsOfExperience: true,
                currentlyPracticing: true,
                practiceName: true,
                practiceLocation: true,
                user: { select: { id: true, name: true } },
            },
        });
        if (!p) throw new NotFoundException({ code: "NOT_FOUND", message: "Profile not found" });
        return p;
    }

    async updateProfile(
        user: SessionUser,
        input: {
            name?: string;
            bio?: string;
            discipline?: string;
            licensingBody?: string;
            specialties?: string[];
            languages?: string[];
            serviceArea?: string;
            photoUrl?: string;
            sessionTypes?: string[];
            yearsOfExperience?: number;
            currentlyPracticing?: boolean;
            practiceName?: string;
            practiceLocation?: string;
        },
    ) {
        if (user.role !== "PHYSIO") {
            throw new ForbiddenException({ code: "FORBIDDEN", message: "Physio only" });
        }
        // Experience fields are validated and saved together.
        let experience: ReturnType<typeof PhysioService.experienceData> | null = null;
        if (input.yearsOfExperience !== undefined || input.currentlyPracticing !== undefined) {
            const parsed = physioExperienceSchema.safeParse({
                yearsOfExperience: input.yearsOfExperience,
                currentlyPracticing: input.currentlyPracticing,
                practiceName: input.practiceName,
                practiceLocation: input.practiceLocation,
            });
            if (!parsed.success) {
                throw new BadRequestException({
                    code: "VALIDATION_ERROR",
                    message: parsed.error.issues[0]?.message ?? "Invalid experience details",
                });
            }
            experience = PhysioService.experienceData(parsed.data);
        }
        if (input.name !== undefined) {
            await this.prisma.client.user.update({
                where: { id: user.id },
                data: { name: input.name.trim() },
            });
        }
        return this.prisma.client.physioProfile.update({
            where: { userId: user.id },
            data: {
                ...(input.bio !== undefined && { bio: input.bio }),
                ...(input.discipline !== undefined && { discipline: input.discipline as import("@physio/db").Discipline }),
                ...(input.licensingBody !== undefined && { licensingBody: input.licensingBody || null }),
                ...(input.specialties !== undefined && { specialties: input.specialties }),
                ...(input.languages !== undefined && { languages: input.languages }),
                ...(input.serviceArea !== undefined && { serviceArea: input.serviceArea }),
                ...(input.photoUrl !== undefined && { photoUrl: input.photoUrl ?? null }),
                ...(input.sessionTypes !== undefined && { sessionTypes: input.sessionTypes }),
                ...(experience ?? {}),
            },
            select: {
                userId: true, bio: true, discipline: true, licensingBody: true,
                specialties: true, languages: true, serviceArea: true,
                photoUrl: true, sessionTypes: true,
                yearsOfExperience: true, currentlyPracticing: true,
                practiceName: true, practiceLocation: true,
                user: { select: { name: true } },
            },
        });
    }

    async updateSettings(
        user: SessionUser,
        input: {
            sessionMinutes?: number;
            bufferMinutes?: number;
            acceptingPatients?: boolean;
            sessionTypes?: string[];
        },
    ) {
        if (user.role !== "PHYSIO") {
            throw new ForbiddenException({ code: "FORBIDDEN", message: "Physio only" });
        }
        return this.prisma.client.physioProfile.update({
            where: { userId: user.id },
            data: {
                ...(input.sessionMinutes !== undefined && { sessionMinutes: input.sessionMinutes }),
                ...(input.bufferMinutes !== undefined && { bufferMinutes: input.bufferMinutes }),
                ...(input.acceptingPatients !== undefined && { acceptingPatients: input.acceptingPatients }),
                ...(input.sessionTypes !== undefined && { sessionTypes: input.sessionTypes }),
            },
            select: {
                sessionMinutes: true,
                bufferMinutes: true,
                acceptingPatients: true,
                sessionTypes: true,
            },
        });
    }

    async listAll() {
        return this.prisma.client.physioProfile.findMany({
            include: { user: { select: { id: true, name: true, email: true } } },
            orderBy: { createdAt: "desc" },
        });
    }

    async verify(
        admin: SessionUser,
        userId: string,
        decision: "VERIFIED" | "REJECTED",
        reason?: string,
        mrtbChecked?: boolean,
    ) {
        if (admin.role !== "ADMIN") {
            throw new ForbiddenException({ code: "FORBIDDEN", message: "Admin only" });
        }

        const profile = await this.prisma.client.physioProfile.findUnique({
            where: { userId },
            include: { user: { select: { email: true, name: true } } },
        });
        if (!profile) throw new NotFoundException({ code: "NOT_FOUND", message: "Physio not found" });

        const updated = await this.prisma.client.$transaction(async (tx) => {
            if (decision === "VERIFIED") {
                await tx.user.update({ where: { id: userId }, data: { role: "PHYSIO" } });
            }
            return tx.physioProfile.update({
                where: { userId },
                data: {
                    licenceStatus: decision,
                    verifiedAt: decision === "VERIFIED" ? new Date() : null,
                    rejectedAt: decision === "REJECTED" ? new Date() : null,
                    rejectionReason: decision === "REJECTED" ? (reason ?? null) : null,
                    ...(decision === "VERIFIED" && mrtbChecked ? { mrtbCheckedAt: new Date() } : {}),
                },
            });
        });

        await this.audit.record({
            actorId: admin.id,
            action: decision === "VERIFIED" ? "physio.verify" : "physio.reject",
            entity: "PhysioProfile",
            entityId: userId,
        });

        const { email } = profile.user;
        const name = escapeHtml(profile.user.name);
        if (decision === "VERIFIED") {
            await this.mail.sendRaw(
                email,
                "Your Rehab360 application has been approved",
                `<p>Hi ${name},</p>
<p>Great news — your licence has been verified and your Rehab360 account is now active.</p>
<p>You can log in and start seeing patients right away.</p>
<p><a href="${process.env.APP_URL ?? "https://rehab360.com.ng"}/pro" style="display:inline-block;background:#1b7d0e;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">Go to your dashboard</a></p>
<p>If you have any questions, reply to this email and we will help you get started.</p>`,
                `Hi ${name},\n\nYour Rehab360 application has been approved. Log in to access your dashboard: ${process.env.APP_URL ?? "https://rehab360.com.ng"}/pro`,
            ).catch(() => { /* non-fatal */ });
        } else {
            await this.mail.sendRaw(
                email,
                "Update on your Rehab360 application",
                `<p>Hi ${name},</p>
<p>Thank you for applying to join Rehab360. After reviewing your documents, we were unable to approve your application at this time.</p>
${reason ? `<p><strong>Reason:</strong> ${escapeHtml(reason)}</p>` : ""}
<p>If you believe this is an error or you have updated documents, please reply to this email and we will review your case.</p>`,
                `Hi ${name},\n\nWe were unable to approve your Rehab360 application at this time.${reason ? `\n\nReason: ${reason}` : ""}\n\nPlease reply to this email if you have questions.`,
            ).catch(() => { /* non-fatal */ });
        }

        return { ...updated, reason: reason ?? null };
    }
}