import { createHash } from "node:crypto";
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import {
    FIRST_CONSULT_PRICE_KOBO, FLYER_RETENTION_DAYS, RESERVED_SLUGS, firstNameInitial, slugFromName, slugSchema,
    type FlyerRequest, type SessionUser,
} from "@physio/shared";
import { PrismaService } from "../prisma/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import { PhysioService } from "../physio/physio.service.js";

/** Appointment states that count as a booking (paid or past payment). */
const BOOKED_STATUSES = ["CONFIRMED", "IN_PROGRESS", "COMPLETED", "NO_SHOW"] as const;

const PROFILE_SELECT = {
    userId: true, licenceStatus: true, discipline: true, specialties: true, languages: true, sessionTypes: true,
    photoUrl: true, photoConsentAt: true, slug: true, slugChangedAt: true,
    user: { select: { name: true } },
} as const;

@Injectable()
export class MarketingService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly audit: AuditService,
        private readonly physio: PhysioService,
    ) { }

    /** The caller's profile, refusing anyone who is not an approved (verified) specialist. */
    private async approved(user: SessionUser) {
        if (user.role !== "PHYSIO") throw new ForbiddenException({ code: "FORBIDDEN", message: "Specialists only" });
        const p = await this.prisma.client.physioProfile.findUnique({ where: { userId: user.id }, select: PROFILE_SELECT });
        if (!p || p.licenceStatus !== "VERIFIED") {
            throw new ForbiddenException({ code: "NOT_APPROVED", message: "Marketing tools open once your profile is approved." });
        }
        return p;
    }

    /** Gives an approved specialist a default slug from their name, the first time it is needed. */
    private async ensureSlug(p: { userId: string; slug: string | null; user: { name: string } }): Promise<string> {
        if (p.slug) return p.slug;
        const base = slugFromName(p.user.name);
        for (let n = 1; n < 500; n++) {
            const candidate = n === 1 ? base : `${base.slice(0, 36)}-${n}`;
            if (RESERVED_SLUGS.has(candidate)) continue;
            const taken = await this.prisma.client.physioProfile.findUnique({ where: { slug: candidate }, select: { userId: true } });
            if (taken) continue;
            try {
                await this.prisma.client.physioProfile.update({ where: { userId: p.userId }, data: { slug: candidate } });
                return candidate;
            } catch {
                // Lost a race for this slug: try the next one.
            }
        }
        throw new ConflictException({ code: "SLUG_UNAVAILABLE", message: "Could not create a booking link. Please try again." });
    }

    /** What a flyer may show: verified profile fields, the current price and the link. Nothing typed in. */
    private flyerContent(p: Awaited<ReturnType<MarketingService["approved"]>>, slug: string) {
        const content = {
            name: p.user.name,
            discipline: p.discipline,
            services: p.specialties,
            sessionTypes: p.sessionTypes,
            languages: p.languages,
            photoUrl: p.photoUrl,
            slug,
            firstConsultKobo: FIRST_CONSULT_PRICE_KOBO,
        };
        const profileHash = createHash("sha256").update(JSON.stringify(content)).digest("hex").slice(0, 24);
        return { ...content, profileHash };
    }

    async getMine(user: SessionUser) {
        const p = await this.approved(user);
        const slug = await this.ensureSlug(p);
        const since = new Date(Date.now() - FLYER_RETENTION_DAYS * 86_400_000);
        const [visits, bookings, completed, recent, latestFlyer] = await Promise.all([
            this.prisma.client.linkVisit.count({ where: { physioId: p.userId } }),
            this.prisma.client.appointment.count({ where: { referredBySpecialistId: p.userId, status: { in: [...BOOKED_STATUSES] } } }),
            this.prisma.client.appointment.count({ where: { referredBySpecialistId: p.userId, status: "COMPLETED" } }),
            this.prisma.client.appointment.findMany({
                where: { referredBySpecialistId: p.userId, status: { in: [...BOOKED_STATUSES] } },
                orderBy: { createdAt: "desc" },
                take: 5,
                select: { id: true, type: true, startsAt: true, status: true, patient: { select: { user: { select: { name: true } } } } },
            }),
            this.prisma.client.flyer.findFirst({ where: { physioId: p.userId, createdAt: { gte: since } }, orderBy: { createdAt: "desc" } }),
        ]);
        const content = this.flyerContent(p, slug);
        return {
            slug,
            slugEditable: !p.slugChangedAt,
            photoConsentAt: p.photoConsentAt,
            stats: { visits, bookings, completed },
            // First name and initial only: no health details, no full names.
            recentBookings: recent.map(a => ({
                id: a.id, type: a.type, startsAt: a.startsAt, status: a.status,
                patient: firstNameInitial(a.patient.user.name),
            })),
            flyer: content,
            latestFlyer: latestFlyer && {
                id: latestFlyer.id, size: latestFlyer.size, template: latestFlyer.template, headline: latestFlyer.headline,
                pngUrl: latestFlyer.pngUrl, pdfUrl: latestFlyer.pdfUrl, createdAt: latestFlyer.createdAt,
                outdated: latestFlyer.profileHash !== content.profileHash,
            },
        };
    }

    /** Content for the flyer renderer. Refuses without approval or photo consent. */
    async flyerData(user: SessionUser) {
        const p = await this.approved(user);
        if (!p.photoConsentAt || !p.photoUrl) {
            throw new BadRequestException({ code: "PHOTO_CONSENT_REQUIRED", message: "Add your photo and confirm you own it before making a flyer." });
        }
        return this.flyerContent(p, await this.ensureSlug(p));
    }

    async updateSlug(user: SessionUser, raw: unknown) {
        const p = await this.approved(user);
        if (p.slugChangedAt) {
            throw new BadRequestException({ code: "SLUG_LOCKED", message: "You have already changed your link once." });
        }
        const parsed = slugSchema.safeParse(raw);
        if (!parsed.success) {
            throw new BadRequestException({ code: "SLUG_INVALID", message: parsed.error.issues[0]?.message ?? "Invalid link" });
        }
        const slug = parsed.data;
        if (slug === p.slug) return { slug, slugEditable: true };
        const taken = await this.prisma.client.physioProfile.findUnique({ where: { slug }, select: { userId: true } });
        if (taken) throw new ConflictException({ code: "SLUG_TAKEN", message: "That link is already taken." });
        try {
            await this.prisma.client.physioProfile.update({ where: { userId: p.userId }, data: { slug, slugChangedAt: new Date() } });
        } catch {
            throw new ConflictException({ code: "SLUG_TAKEN", message: "That link is already taken." });
        }
        await this.audit.record({ actorId: user.id, action: "marketing.slug", entity: "PhysioProfile", entityId: p.userId });
        return { slug, slugEditable: false };
    }

    /** Saves the flyer photo (also the profile photo) with the owner's consent and its time. */
    async setPhoto(user: SessionUser, body: { photoUrl?: unknown; consent?: unknown }) {
        const p = await this.approved(user);
        if (body.consent !== true) {
            throw new BadRequestException({ code: "PHOTO_CONSENT_REQUIRED", message: "Please confirm you own this photo." });
        }
        const url = typeof body.photoUrl === "string" && body.photoUrl ? body.photoUrl : p.photoUrl;
        if (!url || !/^https?:\/\//.test(url) && !url.startsWith("/")) {
            throw new BadRequestException({ code: "PHOTO_REQUIRED", message: "Please add a photo." });
        }
        const updated = await this.prisma.client.physioProfile.update({
            where: { userId: p.userId },
            data: { photoUrl: url, photoConsentAt: new Date() },
            select: { photoUrl: true, photoConsentAt: true },
        });
        await this.audit.record({ actorId: user.id, action: "marketing.photo", entity: "PhysioProfile", entityId: p.userId });
        return updated;
    }

    /**
     * Records a rendered flyer and drops this specialist's flyers older than the
     * retention window. Returns the expired files so the caller can delete them.
     */
    async recordFlyer(user: SessionUser, body: FlyerRequest & { profileHash: string; pngUrl?: string | null; pdfUrl?: string | null }) {
        const content = await this.flyerData(user);
        if (body.profileHash !== content.profileHash) {
            throw new ConflictException({ code: "FLYER_OUTDATED", message: "Your profile changed while the flyer was being made. Please try again." });
        }
        const cutoff = new Date(Date.now() - FLYER_RETENTION_DAYS * 86_400_000);
        const expired = await this.prisma.client.flyer.findMany({ where: { physioId: user.id, createdAt: { lt: cutoff } }, select: { id: true, pngUrl: true, pdfUrl: true } });
        if (expired.length) await this.prisma.client.flyer.deleteMany({ where: { id: { in: expired.map(e => e.id) } } });
        const flyer = await this.prisma.client.flyer.create({
            data: {
                physioId: user.id, size: body.size, template: body.template, headline: body.headline,
                options: body.options, profileHash: content.profileHash,
                pngUrl: body.pngUrl ?? null, pdfUrl: body.pdfUrl ?? null,
            },
        });
        await this.audit.record({ actorId: user.id, action: "marketing.flyer", entity: "Flyer", entityId: flyer.id });
        return { flyer, expiredFiles: expired.flatMap(e => [e.pngUrl, e.pdfUrl]).filter((u): u is string => !!u) };
    }

    // ── Public ──────────────────────────────────────────────────────────────

    async bySlug(slug: string) {
        const p = await this.prisma.client.physioProfile.findUnique({ where: { slug: slug.toLowerCase() }, select: { userId: true, licenceStatus: true, slug: true } });
        if (!p || p.licenceStatus !== "VERIFIED") throw new NotFoundException({ code: "NOT_FOUND", message: "Specialist not found" });
        return { slug: p.slug, profile: await this.physio.getPublic(p.userId) };
    }

    /** Counts a visit to a specialist's link. The web app calls this once per visitor per 30 days. */
    async recordVisit(slug: unknown) {
        if (typeof slug !== "string" || !slug) throw new BadRequestException({ code: "SLUG_REQUIRED", message: "slug is required" });
        const p = await this.prisma.client.physioProfile.findUnique({ where: { slug: slug.toLowerCase() }, select: { userId: true, licenceStatus: true } });
        if (!p || p.licenceStatus !== "VERIFIED") throw new NotFoundException({ code: "NOT_FOUND", message: "Specialist not found" });
        await this.prisma.client.linkVisit.create({ data: { physioId: p.userId } });
        return { physioId: p.userId };
    }
}
