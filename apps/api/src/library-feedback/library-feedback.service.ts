import { Injectable, Logger, NotFoundException } from "@nestjs/common";
import type { ExerciseFeedbackCreateInput, ExerciseFeedbackUpdateInput, SessionUser } from "@physio/shared";
import { PrismaService } from "../prisma/prisma.service.js";
import { MailService } from "../mail/mail.service.js";
import { AuditService } from "../audit/audit.service.js";

const KIND_LABEL: Record<string, string> = {
    CORRECTION: "Correction",
    OBSERVATION: "Observation",
    ADDITION: "Addition / suggestion",
    OTHER: "Other",
};

const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const exerciseSelect = { id: true, csvId: true, name: true, region: true, joint: true } as const;

/**
 * Feedback professionals send about the exercise library. Professionals never edit
 * the library itself: they report here, and the admin decides what changes.
 */
@Injectable()
export class LibraryFeedbackService {
    private readonly logger = new Logger(LibraryFeedbackService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly mail: MailService,
        private readonly audit: AuditService,
    ) { }

    private get appUrl() {
        return process.env.APP_URL ?? "http://localhost:3000";
    }

    async create(user: SessionUser, input: ExerciseFeedbackCreateInput) {
        const exercise = input.exerciseId
            ? await this.prisma.client.exercise.findUnique({ where: { id: input.exerciseId }, select: exerciseSelect })
            : null;
        if (input.exerciseId && !exercise) {
            throw new NotFoundException({ code: "NOT_FOUND", message: "Exercise not found" });
        }

        const created = await this.prisma.client.exerciseFeedback.create({
            data: {
                physioId: user.id,
                exerciseId: exercise?.id ?? null,
                kind: input.kind,
                message: input.message,
            },
            include: { exercise: { select: exerciseSelect } },
        });

        await this.audit.record({
            actorId: user.id,
            action: "library.feedback",
            entity: "ExerciseFeedback",
            entityId: created.id,
        });

        void this.notifyAdmins(user, created.kind, created.message, exercise);
        return created;
    }

    listMine(user: SessionUser) {
        return this.prisma.client.exerciseFeedback.findMany({
            where: { physioId: user.id },
            include: { exercise: { select: exerciseSelect } },
            orderBy: { createdAt: "desc" },
            take: 200,
        });
    }

    listAll(status?: "OPEN" | "RESOLVED") {
        return this.prisma.client.exerciseFeedback.findMany({
            where: status ? { status } : {},
            include: {
                exercise: { select: exerciseSelect },
                physio: { select: { id: true, name: true, email: true } },
            },
            orderBy: { createdAt: "desc" },
            take: 500,
        });
    }

    async update(admin: SessionUser, id: string, input: ExerciseFeedbackUpdateInput) {
        const existing = await this.prisma.client.exerciseFeedback.findUnique({
            where: { id },
            include: {
                exercise: { select: exerciseSelect },
                physio: { select: { name: true, email: true } },
            },
        });
        if (!existing) throw new NotFoundException({ code: "NOT_FOUND", message: "Feedback not found" });

        const resolving = input.status === "RESOLVED" && existing.status !== "RESOLVED";
        const updated = await this.prisma.client.exerciseFeedback.update({
            where: { id },
            data: {
                status: input.status,
                ...(input.adminNote !== undefined && { adminNote: input.adminNote || null }),
                resolvedAt: input.status === "RESOLVED" ? (existing.resolvedAt ?? new Date()) : null,
            },
            include: {
                exercise: { select: exerciseSelect },
                physio: { select: { id: true, name: true, email: true } },
            },
        });

        await this.audit.record({
            actorId: admin.id,
            action: "library.feedback.update",
            entity: "ExerciseFeedback",
            entityId: id,
        });

        if (resolving) {
            const about = existing.exercise ? `${existing.exercise.name}${existing.exercise.csvId ? ` (${existing.exercise.csvId})` : ""}` : "the exercise library";
            const note = updated.adminNote;
            await this.mail.sendRaw(
                existing.physio.email,
                "Your exercise library feedback has been reviewed",
                `<p>Hi ${esc(existing.physio.name)},</p>
<p>Thank you for your feedback on <strong>${esc(about)}</strong>. The Rehab360 team has reviewed it.</p>
${note ? `<p><strong>Reply from the team:</strong><br>${esc(note).replace(/\n/g, "<br>")}</p>` : ""}
<p><a href="${this.appUrl}/pro/library" style="display:inline-block;background:#1b7d0e;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">Open the exercise library</a></p>`,
                `Hi ${existing.physio.name},\n\nThank you for your feedback on ${about}. The Rehab360 team has reviewed it.${note ? `\n\nReply from the team:\n${note}` : ""}\n\n${this.appUrl}/pro/library`,
            ).catch(() => { /* non-fatal */ });
        }

        return updated;
    }

    private async notifyAdmins(
        user: SessionUser,
        kind: string,
        message: string,
        exercise: { name: string; csvId: string | null } | null,
    ) {
        try {
            const admins = await this.prisma.client.user.findMany({
                where: { role: "ADMIN", status: "ACTIVE" },
                select: { email: true },
            });
            const about = exercise ? `${exercise.name}${exercise.csvId ? ` (${exercise.csvId})` : ""}` : "General library feedback";
            const label = KIND_LABEL[kind] ?? kind;
            const link = `${this.appUrl}/admin/library-feedback`;
            await Promise.all(admins.map((a) =>
                this.mail.sendRaw(
                    a.email,
                    `Exercise library ${label.toLowerCase()}: ${about}`,
                    `<p><strong>${esc(user.name)}</strong> sent a ${esc(label.toLowerCase())} about <strong>${esc(about)}</strong>:</p>
<blockquote style="border-left:3px solid #d9e3ec;margin:0;padding:4px 12px;color:#022449;">${esc(message).replace(/\n/g, "<br>")}</blockquote>
<p><a href="${link}">Review library feedback</a></p>`,
                    `${user.name} sent a ${label.toLowerCase()} about ${about}:\n\n${message}\n\nReview: ${link}`,
                ).catch(() => { /* non-fatal */ }),
            ));
        } catch (err) {
            this.logger.warn(`Could not notify admins of library feedback: ${(err as Error).message}`);
        }
    }
}
