import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { hasAnimation, type ExerciseTrialCreateInput, type ExerciseTrialFeedbackInput, type SessionUser } from "@physio/shared";
import { EXERCISE_NOT_LIVE } from "../common/live-exercises.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";

const ACTIVE_STATUSES = ["IN_PROGRESS", "CONFIRMED"] as const;

/**
 * "Try first": during a live session the professional sends an exercise for the
 * patient to try. Nothing is added to the patient's plan here; the professional
 * adds it to the plan (and sends the plan) separately once feedback is in.
 * The patient's page and the professional's page poll `list` every few seconds.
 */
@Injectable()
export class ExerciseTrialsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly audit: AuditService,
    ) { }

    private async appointmentFor(user: SessionUser, appointmentId: string) {
        const appt = await this.prisma.client.appointment.findUnique({ where: { id: appointmentId } });
        if (!appt) throw new NotFoundException({ code: "NOT_FOUND", message: "Appointment not found" });
        const mine = appt.patientId === user.id || appt.physioId === user.id || user.role === "ADMIN";
        if (!mine) throw new ForbiddenException({ code: "FORBIDDEN", message: "Not your appointment" });
        return appt;
    }

    private async trialFor(appointmentId: string, trialId: string) {
        const trial = await this.prisma.client.exerciseTrial.findUnique({ where: { id: trialId } });
        if (!trial || trial.appointmentId !== appointmentId) {
            throw new NotFoundException({ code: "NOT_FOUND", message: "Exercise trial not found" });
        }
        return trial;
    }

    async send(user: SessionUser, appointmentId: string, input: ExerciseTrialCreateInput) {
        if (user.role !== "PHYSIO") throw new ForbiddenException({ code: "FORBIDDEN", message: "Physio only" });
        const appt = await this.appointmentFor(user, appointmentId);
        if (appt.physioId !== user.id) throw new ForbiddenException({ code: "FORBIDDEN", message: "Not your appointment" });
        if (!(ACTIVE_STATUSES as readonly string[]).includes(appt.status)) {
            throw new BadRequestException({ code: "SESSION_NOT_ACTIVE", message: "Session must be active to send exercises" });
        }
        const exercise = await this.prisma.client.exercise.findUnique({ where: { id: input.exerciseId } });
        if (!exercise) throw new NotFoundException({ code: "NOT_FOUND", message: "Exercise not found" });
        if (!hasAnimation(exercise)) throw new BadRequestException(EXERCISE_NOT_LIVE);

        const trial = await this.prisma.client.exerciseTrial.create({
            data: {
                appointmentId,
                exerciseId: input.exerciseId,
                sets: input.sets ?? null,
                reps: input.reps ?? null,
                holdSeconds: input.holdSeconds ?? null,
                note: input.note || null,
            },
            include: { exercise: true },
        });
        await this.audit.record({ actorId: user.id, action: "record.update", entity: "Appointment", entityId: appointmentId });
        return trial;
    }

    async list(user: SessionUser, appointmentId: string) {
        await this.appointmentFor(user, appointmentId);
        return this.prisma.client.exerciseTrial.findMany({
            where: { appointmentId },
            include: { exercise: true },
            orderBy: { sentAt: "asc" },
        });
    }

    /** The patient has the exercise on screen. */
    async open(user: SessionUser, appointmentId: string, trialId: string) {
        const appt = await this.appointmentFor(user, appointmentId);
        if (appt.patientId !== user.id) throw new ForbiddenException({ code: "FORBIDDEN", message: "Patient only" });
        const trial = await this.trialFor(appointmentId, trialId);
        if (trial.status !== "SENT") return trial;
        return this.prisma.client.exerciseTrial.update({
            where: { id: trialId },
            data: { status: "OPENED", openedAt: new Date() },
            include: { exercise: true },
        });
    }

    async feedback(user: SessionUser, appointmentId: string, trialId: string, input: ExerciseTrialFeedbackInput) {
        const appt = await this.appointmentFor(user, appointmentId);
        if (appt.patientId !== user.id) throw new ForbiddenException({ code: "FORBIDDEN", message: "Patient only" });
        const trial = await this.trialFor(appointmentId, trialId);
        if (trial.status === "CANCELLED") {
            throw new BadRequestException({ code: "TRIAL_CANCELLED", message: "Your specialist cancelled this exercise" });
        }
        const updated = await this.prisma.client.exerciseTrial.update({
            where: { id: trialId },
            data: {
                status: "DONE",
                openedAt: trial.openedAt ?? new Date(),
                feel: input.rating,
                painScore: input.painScore ?? null,
                feedbackNote: input.comment || null,
                feedbackAt: new Date(),
            },
            include: { exercise: true },
        });
        await this.audit.record({ actorId: user.id, action: "record.update", entity: "Appointment", entityId: appointmentId });
        return updated;
    }

    async cancel(user: SessionUser, appointmentId: string, trialId: string) {
        const appt = await this.appointmentFor(user, appointmentId);
        if (appt.physioId !== user.id) throw new ForbiddenException({ code: "FORBIDDEN", message: "Physio only" });
        const trial = await this.trialFor(appointmentId, trialId);
        if (trial.status === "DONE" || trial.status === "CANCELLED") return { ...trial };
        return this.prisma.client.exerciseTrial.update({
            where: { id: trialId },
            data: { status: "CANCELLED", cancelledAt: new Date() },
            include: { exercise: true },
        });
    }
}
