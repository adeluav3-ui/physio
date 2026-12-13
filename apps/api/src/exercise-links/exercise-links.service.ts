import { randomBytes } from "node:crypto";
import { BadRequestException, ForbiddenException, GoneException, Injectable, Logger, NotFoundException } from "@nestjs/common";
import {
    EXERCISE_LINK_INACTIVE_DAYS, EXERCISE_LINK_TOKEN_PATTERN, exerciseLinkState, lagosDay,
    type ExerciseLinkCreateInput, type ExerciseLinkDoneInput, type SessionUser,
} from "@physio/shared";
import { PrismaService } from "../prisma/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import { MailService, escapeHtml } from "../mail/mail.service.js";

const DAY_MS = 24 * 3600 * 1000;

/** Exercise fields the public page needs to show and explain an exercise. */
const PUBLIC_EXERCISE_SELECT = {
    name: true, region: true, howTo: true, instructions: true, cues: true, position: true, precautions: true,
    videoUrl: true, poseKey: true, poseData: true, csvId: true,
} as const;

/** A Lagos calendar day ("2026-12-13") as the Date Prisma stores in a @db.Date column. */
function dayDate(day: string): Date {
    return new Date(`${day}T00:00:00.000Z`);
}

function dayString(d: Date): string {
    return d.toISOString().slice(0, 10);
}

@Injectable()
export class ExerciseLinksService {
    private readonly logger = new Logger(ExerciseLinksService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly audit: AuditService,
        private readonly mail: MailService,
    ) { }

    /** Only approved (verified) specialists can send exercises by link. */
    private async approved(user: SessionUser) {
        if (user.role !== "PHYSIO") throw new ForbiddenException({ code: "FORBIDDEN", message: "Specialists only" });
        const p = await this.prisma.client.physioProfile.findUnique({ where: { userId: user.id }, select: { userId: true, licenceStatus: true } });
        if (!p || p.licenceStatus !== "VERIFIED") {
            throw new ForbiddenException({ code: "NOT_APPROVED", message: "You can share exercises once your profile is approved." });
        }
        return p;
    }

    private async owned(user: SessionUser, id: string) {
        await this.approved(user);
        const link = await this.prisma.client.exerciseLink.findUnique({ where: { id } });
        if (!link || link.physioId !== user.id) throw new NotFoundException({ code: "NOT_FOUND", message: "Link not found" });
        return link;
    }

    async create(user: SessionUser, input: ExerciseLinkCreateInput, now: Date = new Date()) {
        await this.approved(user);
        const ids = Array.from(new Set(input.items.map(i => i.exerciseId)));
        const found = await this.prisma.client.exercise.count({ where: { id: { in: ids } } });
        if (found !== ids.length) throw new BadRequestException({ code: "EXERCISE_NOT_FOUND", message: "One of the exercises is no longer in the library." });

        const link = await this.prisma.client.exerciseLink.create({
            data: {
                token: randomBytes(24).toString("base64url"),
                physioId: user.id,
                label: input.label,
                note: input.note || null,
                durationDays: input.durationDays,
                expiresAt: new Date(now.getTime() + input.durationDays * DAY_MS),
                items: {
                    create: input.items.map((i, position) => ({
                        exerciseId: i.exerciseId, position, sets: i.sets, reps: i.reps, holdSeconds: i.holdSeconds ?? 0,
                        frequency: i.frequency, notes: i.notes || null,
                    })),
                },
            },
            select: { id: true, token: true, expiresAt: true },
        });
        await this.audit.record({ actorId: user.id, action: "exercise_link.create", entity: "ExerciseLink", entityId: link.id });
        return link;
    }

    /** The specialist's links, newest first, with a progress summary for each. */
    async list(user: SessionUser, now: Date = new Date()) {
        await this.approved(user);
        const links = await this.prisma.client.exerciseLink.findMany({
            where: { physioId: user.id },
            orderBy: { createdAt: "desc" },
            take: 200,
            include: { items: { select: { id: true, logs: { select: { day: true } } } } },
        });
        const today = lagosDay(now);
        return links.map(l => {
            const days = new Set(l.items.flatMap(i => i.logs.map(g => dayString(g.day))));
            const doneToday = l.items.filter(i => i.logs.some(g => dayString(g.day) === today)).length;
            return {
                id: l.id, token: l.token, label: l.label, durationDays: l.durationDays,
                createdAt: l.createdAt, expiresAt: l.expiresAt, state: exerciseLinkState(l, now),
                openedAt: l.openedAt, lastActivityAt: l.lastActivityAt,
                exerciseCount: l.items.length, daysActive: days.size, doneToday,
            };
        });
    }

    /** One link with its exercises and every "done" recorded against it. */
    async detail(user: SessionUser, id: string, now: Date = new Date()) {
        await this.owned(user, id);
        const l = await this.prisma.client.exerciseLink.findUniqueOrThrow({
            where: { id },
            include: {
                items: {
                    orderBy: { position: "asc" },
                    include: {
                        exercise: { select: { id: true, name: true, region: true } },
                        logs: { orderBy: { day: "desc" }, select: { day: true, feel: true, painScore: true, createdAt: true } },
                    },
                },
            },
        });
        return {
            id: l.id, token: l.token, label: l.label, note: l.note, durationDays: l.durationDays,
            createdAt: l.createdAt, expiresAt: l.expiresAt, revokedAt: l.revokedAt, state: exerciseLinkState(l, now),
            openedAt: l.openedAt, lastActivityAt: l.lastActivityAt,
            items: l.items.map(i => ({
                id: i.id, sets: i.sets, reps: i.reps, holdSeconds: i.holdSeconds, frequency: i.frequency, notes: i.notes,
                exercise: i.exercise,
                logs: i.logs.map(g => ({ day: dayString(g.day), feel: g.feel, painScore: g.painScore, at: g.createdAt })),
            })),
        };
    }

    async revoke(user: SessionUser, id: string, now: Date = new Date()) {
        const link = await this.owned(user, id);
        if (!link.revokedAt) {
            await this.prisma.client.exerciseLink.update({ where: { id }, data: { revokedAt: now } });
            await this.audit.record({ actorId: user.id, action: "exercise_link.revoke", entity: "ExerciseLink", entityId: id });
        }
        return { ok: true };
    }

    private async byToken(token: string) {
        if (typeof token !== "string" || !EXERCISE_LINK_TOKEN_PATTERN.test(token)) {
            throw new NotFoundException({ code: "NOT_FOUND", message: "This link is not valid." });
        }
        const link = await this.prisma.client.exerciseLink.findUnique({ where: { token } });
        if (!link) throw new NotFoundException({ code: "NOT_FOUND", message: "This link is not valid." });
        return link;
    }

    /**
     * Public: what the person with the link sees. Never includes the specialist's label for them.
     * An ended or switched-off link shows only who sent it.
     */
    async publicView(token: string, now: Date = new Date()) {
        const link = await this.byToken(token);
        const state = exerciseLinkState(link, now);
        const physio = await this.prisma.client.physioProfile.findUnique({
            where: { userId: link.physioId },
            select: { discipline: true, user: { select: { name: true } } },
        });
        const from = { name: physio?.user.name ?? "Your specialist", discipline: physio?.discipline ?? null };
        if (state !== "ACTIVE") return { state, from, expiresAt: link.expiresAt };

        if (!link.openedAt) {
            await this.prisma.client.exerciseLink.update({ where: { id: link.id }, data: { openedAt: now } });
        }
        const today = lagosDay(now);
        const items = await this.prisma.client.exerciseLinkItem.findMany({
            where: { linkId: link.id },
            orderBy: { position: "asc" },
            include: { exercise: { select: PUBLIC_EXERCISE_SELECT }, logs: { select: { day: true } } },
        });
        const days = new Set(items.flatMap(i => i.logs.map(g => dayString(g.day))));
        return {
            state, from, note: link.note, createdAt: link.createdAt, expiresAt: link.expiresAt, durationDays: link.durationDays,
            today,
            daysActive: days.size,
            items: items.map(i => ({
                id: i.id, sets: i.sets, reps: i.reps, holdSeconds: i.holdSeconds, frequency: i.frequency, notes: i.notes,
                exercise: i.exercise,
                doneToday: i.logs.some(g => dayString(g.day) === today),
            })),
        };
    }

    private async activeForWrite(token: string, now: Date) {
        const link = await this.byToken(token);
        const state = exerciseLinkState(link, now);
        if (state === "OFF") throw new GoneException({ code: "LINK_OFF", message: "Your specialist has switched this link off." });
        if (state === "ENDED") throw new GoneException({ code: "LINK_ENDED", message: "This exercise plan has ended." });
        return link;
    }

    private async ownItem(linkId: string, itemId: string) {
        const item = await this.prisma.client.exerciseLinkItem.findUnique({ where: { id: itemId }, select: { linkId: true } });
        if (!item || item.linkId !== linkId) throw new NotFoundException({ code: "NOT_FOUND", message: "Exercise not found" });
    }

    /** Public: mark one exercise done today (once per exercise per Lagos day), with how it felt. */
    async markDone(token: string, input: ExerciseLinkDoneInput, now: Date = new Date()) {
        const link = await this.activeForWrite(token, now);
        await this.ownItem(link.id, input.itemId);
        const day = dayDate(lagosDay(now));
        const data = { feel: input.feel ?? null, painScore: input.painScore ?? null };
        await this.prisma.client.exerciseLinkLog.upsert({
            where: { itemId_day: { itemId: input.itemId, day } },
            create: { itemId: input.itemId, day, ...data },
            update: data,
        });
        await this.prisma.client.exerciseLink.update({ where: { id: link.id }, data: { lastActivityAt: now } });
        return { ok: true };
    }

    /** Public: undo today's "done" for one exercise (a mistaken tap). Earlier days stay as they are. */
    async undoDone(token: string, itemId: string, now: Date = new Date()) {
        const link = await this.activeForWrite(token, now);
        await this.ownItem(link.id, itemId);
        await this.prisma.client.exerciseLinkLog.deleteMany({ where: { itemId, day: dayDate(lagosDay(now)) } });
        return { ok: true };
    }

    /**
     * Emails the specialist when a live link has had nothing marked done for EXERCISE_LINK_INACTIVE_DAYS
     * (counted from the last "done", or from when the link was made). One email per quiet spell:
     * a new "done" starts a new spell.
     */
    async notifyInactive(now: Date = new Date()) {
        const cutoff = new Date(now.getTime() - EXERCISE_LINK_INACTIVE_DAYS * DAY_MS);
        const links = await this.prisma.client.exerciseLink.findMany({
            where: {
                revokedAt: null,
                expiresAt: { gt: now },
                OR: [
                    { lastActivityAt: { lte: cutoff } },
                    { lastActivityAt: null, createdAt: { lte: cutoff } },
                ],
            },
            include: { physio: { select: { user: { select: { email: true, name: true } } } } },
        });
        const appUrl = process.env.APP_URL ?? "http://localhost:3000";
        let sent = 0;
        for (const l of links) {
            const since = l.lastActivityAt ?? l.createdAt;
            if (l.inactivityEmailedAt && l.inactivityEmailedAt >= since) continue;
            const when = since.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Lagos" });
            const what = l.lastActivityAt
                ? `has not marked any exercises done since ${when}`
                : l.openedAt ? `opened the exercises you sent on ${when} but has not marked any done` : `has not opened the exercises you sent on ${when}`;
            const url = `${appUrl}/pro/share/${l.id}`;
            const name = l.physio.user.name;
            await this.mail.sendRaw(
                l.physio.user.email,
                `Check in with ${l.label}`,
                `<p>Hi ${escapeHtml(name)},</p>
<p><b>${escapeHtml(l.label)}</b> ${escapeHtml(what)}.</p>
<p>A quick message may help them get back on track.</p>
<p><a href="${url}">See their progress</a></p>`,
                `Hi ${name},\n\n${l.label} ${what}.\n\nA quick message may help them get back on track.\n\nSee their progress: ${url}`,
            );
            await this.prisma.client.exerciseLink.update({ where: { id: l.id }, data: { inactivityEmailedAt: now } });
            sent++;
        }
        if (sent) this.logger.log(`Exercise link check-ins: sent ${sent} email(s)`);
        return sent;
    }
}
