import {
    BadRequestException,
    ForbiddenException,
    Injectable,
    NotFoundException,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import {
    type BookAppointmentInput,
    type SessionUser,
    type FeeRates,
    PATIENT_CANCEL_FREE_HOURS,
    FIRST_CONSULT_PRICE_KOBO,
    FOLLOW_UP_PRICE_KOBO,
    STANDARD_RATES,
    calcFeeBreakdownWithRates,
    HOME_VISITS_ENABLED,
    FREE_INTRO_VIDEO_SESSIONS,
    parseReferral,
} from "@physio/shared";
import { PrismaService } from "../prisma/prisma.service.js";
import { PaymentsService } from "../payments/payments.service.js";
import { SlotService } from "./slot.service.js";
import { SlotHoldService } from "./slot-hold.service.js";
import { AuditService } from "../audit/audit.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { PatientsService } from "../patients/patients.service.js";
import { WalletService } from "../wallet/wallet.service.js";
import { RemindersService } from "../reminders/reminders.service.js";

@Injectable()
export class BookingService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly slots: SlotService,
        private readonly holds: SlotHoldService,
        private readonly payments: PaymentsService,
        private readonly audit: AuditService,
        private readonly notifications: NotificationsService,
        private readonly patients: PatientsService,
        private readonly wallet: WalletService,
        private readonly reminders: RemindersService,
    ) { }

    /** Returns the rate bundle currently in effect (pilot or standard). */
    private async activeRates(): Promise<FeeRates> {
        const settings = await this.prisma.client.pilotSettings.findUnique({ where: { id: 1 } });
        if (!settings || !settings.pilotModeEnabled) return STANDARD_RATES;
        const now = new Date();
        const active = now >= settings.pilotStartDate && now <= settings.pilotEndDate;
        if (!active) return STANDARD_RATES;
        return {
            commissionBps: settings.commissionBps,
            serviceFeeBps: settings.serviceFeeBps,
            serviceFeeCapKobo: settings.serviceFeeCapKobo,
            videoAddonKobo: settings.videoAddonKobo,
        };
    }

    /**
     * Own-link attribution. A booking is tagged when the patient arrived through
     * this same specialist's link within the attribution window. When the pilot's
     * own-referral commission is switched on, that rate replaces the commission;
     * it is snapshotted on the payment like every other rate. Off by default.
     */
    private async referralFor(physioId: string, referral: string | null | undefined, rates: FeeRates) {
        const ref = parseReferral(referral);
        if (!ref || ref.physioId !== physioId) return { referredBySpecialistId: null as string | null, rates };
        const settings = await this.prisma.client.pilotSettings.findUnique({
            where: { id: 1 },
            select: { ownReferralCommissionEnabled: true, ownReferralCommissionBps: true },
        });
        const own = settings?.ownReferralCommissionEnabled && settings.ownReferralCommissionBps !== null && settings.ownReferralCommissionBps !== undefined
            ? settings.ownReferralCommissionBps : null;
        return { referredBySpecialistId: physioId, rates: own === null ? rates : { ...rates, commissionBps: own } };
    }

    /**
     * Price quote for the booking screen. Uses the same rate bundle and fee function as
     * book(), so the total shown is the total charged. Also reports the free video
     * sessions allowance (pilot or standard) and how many video sessions this patient
     * has already had, for the "n of N free" label.
     */
    async quote(user: SessionUser, type: "ASSESSMENT" | "FOLLOW_UP") {
        if (user.role !== "PATIENT") {
            throw new ForbiddenException({ code: "FORBIDDEN", message: "Patient only" });
        }
        const rates = await this.activeRates();
        const settings = await this.prisma.client.pilotSettings.findUnique({ where: { id: 1 } });
        const now = new Date();
        const pilot = !!settings?.pilotModeEnabled && now >= settings.pilotStartDate && now <= settings.pilotEndDate;
        const baseKobo = type === "ASSESSMENT" ? FIRST_CONSULT_PRICE_KOBO : FOLLOW_UP_PRICE_KOBO;
        const fees = calcFeeBreakdownWithRates(baseKobo, rates);
        const videoSessionsUsed = await this.prisma.client.appointment.count({
            where: { patientId: user.id, mode: "VIDEO", status: { in: ["CONFIRMED", "IN_PROGRESS", "COMPLETED"] } },
        });
        return {
            pilot,
            baseKobo,
            serviceFeeBps: rates.serviceFeeBps,
            serviceFeeKobo: fees.serviceFeeKobo,
            /** Video add-on included in totalKobo (what book() charges). */
            videoAddonKobo: fees.videoAddonKobo,
            /** Video add-on rate once the free sessions are used. */
            videoAddonRateKobo: rates.videoAddonKobo,
            freeVideoSessions: pilot ? settings!.freeIntroVideoSessions : FREE_INTRO_VIDEO_SESSIONS,
            videoSessionsUsed,
            totalKobo: fees.patientTotal,
            cancelFreeHours: PATIENT_CANCEL_FREE_HOURS,
        };
    }

    async listForPatient(user: SessionUser) {
        return this.prisma.client.appointment.findMany({
            where: { patientId: user.id },
            orderBy: { startsAt: "desc" },
            include: { payment: true, physio: { include: { user: true } } },
        });
    }

    async getMySpecialists(user: SessionUser) {
        if (user.role !== "PATIENT") {
            throw new ForbiddenException({ code: "FORBIDDEN", message: "Patient only" });
        }

        const appointments = await this.prisma.client.appointment.findMany({
            where: {
                patientId: user.id,
                status: { in: ["CONFIRMED", "COMPLETED", "IN_PROGRESS"] },
            },
            orderBy: { startsAt: "desc" },
            distinct: ["physioId"],
            select: {
                physioId: true,
                startsAt: true,
                physio: {
                    select: {
                        userId: true,
                        discipline: true,
                        photoUrl: true,
                        sessionTypes: true,
                        user: { select: { name: true } },
                    },
                },
            },
        });

        const physioIds = appointments.map((a) => a.physioId);

        const [packages, nextSlots] = await Promise.all([
            this.prisma.client.package.findMany({
                where: { patientId: user.id, physioId: { in: physioIds }, status: "ACTIVE" },
                select: { id: true, physioId: true, size: true, remaining: true, expiresAt: true },
            }),
            Promise.all(
                physioIds.map((id) =>
                    this.slots.nextAvailable(id).then((s) => ({ physioId: id, next: s })),
                ),
            ),
        ]);

        return appointments.map((a) => ({
            physio: a.physio,
            lastVisit: a.startsAt,
            activePackage: packages.find((p) => p.physioId === a.physioId) ?? null,
            nextAvailableSlot: nextSlots.find((s) => s.physioId === a.physioId)?.next ?? null,
        }));
    }

    async listForPhysio(user: SessionUser, from?: Date, to?: Date) {
        const appts = await this.prisma.client.appointment.findMany({
            where: {
                physioId: user.id,
                ...(from || to
                    ? { startsAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
                    : {}),
            },
            orderBy: { startsAt: "asc" },
            include: { patient: { include: { user: true } }, payment: true },
        });
        if (appts.length > 0) {
            await this.audit.record({
                actorId: user.id,
                action: "record.list",
                entity: "Appointment",
                entityId: user.id,
            });
        }
        return appts;
    }

    async book(user: SessionUser, input: BookAppointmentInput, referral?: string | null) {
        if (user.role !== "PATIENT") {
            throw new ForbiddenException({ code: "FORBIDDEN", message: "Only patients can book" });
        }

        if (input.mode === "HOME" && !HOME_VISITS_ENABLED) {
            throw new BadRequestException({ code: "FEATURE_DISABLED", message: "Home visit booking is not available yet" });
        }

        const startsAt = new Date(input.startsAt);
        if (Number.isNaN(startsAt.getTime())) {
            throw new BadRequestException({ code: "INVALID_DATE", message: "Invalid start time" });
        }

        // For ASSESSMENT, intake must exist, belong to user, and be GREEN/FLAG (not IN_PERSON_REQUIRED).
        if (input.type === "ASSESSMENT") {
            if (!input.intakeId) {
                throw new BadRequestException({ code: "INTAKE_REQUIRED", message: "Intake required before assessment" });
            }
            const intake = await this.prisma.client.intake.findUnique({
                where: { id: input.intakeId },
                include: { triage: true },
            });
            if (!intake || intake.patientId !== user.id) {
                throw new ForbiddenException({ code: "INVALID_INTAKE", message: "Intake not found for this patient" });
            }
            if (intake.triage?.level === "IN_PERSON_REQUIRED") {
                throw new BadRequestException({
                    code: "TRIAGE_IN_PERSON_REQUIRED",
                    message: "Online booking is not available for this case. Please seek in-person care.",
                });
            }
        }

        const physio = await this.prisma.client.physioProfile.findUnique({
            where: { userId: input.physioId },
            include: { user: true },
        });
        if (!physio) throw new NotFoundException({ code: "PHYSIO_NOT_FOUND", message: "Physio not found" });
        if (physio.licenceStatus !== "VERIFIED") {
            throw new BadRequestException({ code: "PHYSIO_NOT_VERIFIED", message: "This physio is not yet verified" });
        }

        const complete = await this.patients.isComplete(user.id);
        if (!complete) {
            throw new BadRequestException({
                code: "PROFILE_INCOMPLETE",
                message: "Please complete your profile details before booking",
            });
        }

        const bookable = await this.slots.isSlotBookable(
            input.physioId,
            startsAt,
            input.durationMinutes,
            input.mode,
        );
        if (!bookable) {
            throw new BadRequestException({ code: "SLOT_UNAVAILABLE", message: "That slot is no longer available" });
        }

        const endsAt = new Date(startsAt.getTime() + input.durationMinutes * 60_000);
        const baseAmountKobo = input.type === "ASSESSMENT" ? FIRST_CONSULT_PRICE_KOBO : FOLLOW_UP_PRICE_KOBO;
        const { referredBySpecialistId, rates } = await this.referralFor(input.physioId, referral, await this.activeRates());
        const feeBreakdown = calcFeeBreakdownWithRates(baseAmountKobo, rates);
        const amountKobo = feeBreakdown.patientTotal;

        const reference = `appt-${randomUUID()}`;

        // Check wallet balance and compute how much Paystack needs to charge.
        const walletBalance = await this.wallet.getBalanceInternal(user.id);
        const walletPortion = Math.min(walletBalance, amountKobo);
        const paystackAmount = amountKobo - walletPortion;

        // Create a slot hold so the slot is blocked during checkout.
        const hold = await this.holds.createHold(input.physioId, user.id, startsAt, endsAt);

        if (paystackAmount === 0) {
            // Wallet fully covers the cost — confirm immediately, no Paystack redirect.
            const appointment = await this.prisma.client.$transaction(async (tx) => {
                const appt = await tx.appointment.create({
                    data: {
                        patientId: user.id,
                        physioId: input.physioId,
                        type: input.type,
                        mode: input.mode,
                        startsAt,
                        endsAt,
                        status: "CONFIRMED",
                        intakeId: input.type === "ASSESSMENT" ? (input.intakeId ?? null) : null,
                        referredBySpecialistId,
                    },
                });
                await tx.payment.create({
                    data: {
                        appointmentId: appt.id,
                        amountKobo,
                        walletAmountKobo: amountKobo,
                        status: "HELD",
                        providerRef: reference,
                        commissionBpsPaid: rates.commissionBps,
                        serviceFeeBpsPaid: rates.serviceFeeBps,
                        serviceFeeCapKoboPaid: rates.serviceFeeCapKobo,
                        videoAddonKoboPaid: rates.videoAddonKobo,
                    },
                });
                return appt;
            });

            await this.holds.confirmHold(hold.id, appointment.id);
            await this.wallet.sessionDebit(user.id, amountKobo, appointment.id);
            await this.payments.recordLedger({
                appointmentId: appointment.id,
                type: "CHARGE",
                amountKobo,
                note: "Paid from wallet",
            });
            await this.payments.recordLedger({
                appointmentId: appointment.id,
                type: "HOLD",
                amountKobo: -amountKobo,
                note: "Held pending session completion",
            });
            await this.audit.record({
                actorId: user.id,
                action: "booking.create",
                entity: "Appointment",
                entityId: appointment.id,
            });
            await this.notifications.sendAppointmentConfirmed(appointment.id);

            return { appointmentId: appointment.id, authorizationUrl: null, reference };
        }

        // Paystack covers all or part — wallet portion (may be 0) debited on confirmation.
        const { appointment } = await this.prisma.client.$transaction(async (tx) => {
            const appointment = await tx.appointment.create({
                data: {
                    patientId: user.id,
                    physioId: input.physioId,
                    type: input.type,
                    mode: input.mode,
                    startsAt,
                    endsAt,
                    status: "PENDING_PAYMENT",
                    intakeId: input.type === "ASSESSMENT" ? (input.intakeId ?? null) : null,
                    referredBySpecialistId,
                },
            });
            await tx.payment.create({
                data: {
                    appointmentId: appointment.id,
                    amountKobo,
                    walletAmountKobo: walletPortion,
                    status: "PENDING",
                    providerRef: reference,
                    commissionBpsPaid: rates.commissionBps,
                    serviceFeeBpsPaid: rates.serviceFeeBps,
                    serviceFeeCapKoboPaid: rates.serviceFeeCapKobo,
                    videoAddonKoboPaid: rates.videoAddonKobo,
                },
            });
            return { appointment };
        });

        await this.holds.confirmHold(hold.id, appointment.id);

        const appUrl = process.env.APP_URL ?? "http://localhost:3000";
        const init = await this.payments.initializeCharge({
            email: user.email,
            amountKobo: paystackAmount,
            currency: "NGN",
            reference,
            callbackUrl: `${appUrl}/app/payments/callback`,
            metadata: { appointmentId: appointment.id },
        });

        await this.audit.record({
            actorId: user.id,
            action: "booking.create",
            entity: "Appointment",
            entityId: appointment.id,
        });

        return {
            appointmentId: appointment.id,
            authorizationUrl: init.authorizationUrl,
            reference,
        };
    }

    async getById(user: SessionUser, appointmentId: string) {
        const appt = await this.prisma.client.appointment.findUnique({
            where: { id: appointmentId },
            include: {
                payment: true,
                intake: { include: { triage: true } },
                physio: { include: { user: true } },
                patient: { include: { user: true } },
            },
        });
        if (!appt) throw new NotFoundException({ code: "NOT_FOUND", message: "Appointment not found" });

        const isOwner = appt.patientId === user.id || appt.physioId === user.id;
        if (!isOwner && user.role !== "ADMIN") {
            throw new ForbiddenException({ code: "FORBIDDEN", message: "Not your appointment" });
        }

        await this.audit.record({
            actorId: user.id,
            action: "record.view",
            entity: "Appointment",
            entityId: appt.id,
        });

        return appt;
    }

    async bookExpress(user: SessionUser, physioId: string, mode: "VIDEO" | "AUDIO" | "CHAT" = "VIDEO", referral?: string | null) {
        if (user.role !== "PATIENT") {
            throw new ForbiddenException({ code: "FORBIDDEN", message: "Only patients can book" });
        }

        const physio = await this.prisma.client.physioProfile.findUnique({
            where: { userId: physioId },
            include: { user: true },
        });
        if (!physio) throw new NotFoundException({ code: "PHYSIO_NOT_FOUND", message: "Physio not found" });
        if (physio.licenceStatus !== "VERIFIED") {
            throw new BadRequestException({ code: "PHYSIO_NOT_VERIFIED", message: "This physio is not yet verified" });
        }

        const complete = await this.patients.isComplete(user.id);
        if (!complete) {
            throw new BadRequestException({
                code: "PROFILE_INCOMPLETE",
                message: "Please complete your profile details before booking",
            });
        }

        const now = new Date();
        const startsAt = new Date(now.getTime() - 60_000);
        const endsAt = new Date(now.getTime() + 29 * 60_000);
        const baseAmountKobo = FIRST_CONSULT_PRICE_KOBO;
        const { referredBySpecialistId: expressReferredBy, rates: expressRates } = await this.referralFor(physioId, referral, await this.activeRates());
        const expressFeeBreakdown = calcFeeBreakdownWithRates(baseAmountKobo, expressRates);
        const amountKobo = expressFeeBreakdown.patientTotal;
        const reference = `appt-${randomUUID()}`;

        const walletBalance = await this.wallet.getBalanceInternal(user.id);
        const walletPortion = Math.min(walletBalance, amountKobo);
        const paystackAmount = amountKobo - walletPortion;

        if (paystackAmount === 0) {
            const appointment = await this.prisma.client.$transaction(async (tx) => {
                const appt = await tx.appointment.create({
                    data: {
                        patientId: user.id,
                        physioId,
                        type: "ASSESSMENT",
                        referredBySpecialistId: expressReferredBy,
                        mode,
                        startsAt,
                        endsAt,
                        status: "CONFIRMED",
                    },
                });
                await tx.payment.create({
                    data: {
                        appointmentId: appt.id,
                        amountKobo,
                        walletAmountKobo: amountKobo,
                        status: "HELD",
                        providerRef: reference,
                        commissionBpsPaid: expressRates.commissionBps,
                        serviceFeeBpsPaid: expressRates.serviceFeeBps,
                        serviceFeeCapKoboPaid: expressRates.serviceFeeCapKobo,
                        videoAddonKoboPaid: expressRates.videoAddonKobo,
                    },
                });
                return appt;
            });

            await this.wallet.sessionDebit(user.id, amountKobo, appointment.id);
            await this.payments.recordLedger({ appointmentId: appointment.id, type: "CHARGE", amountKobo, note: "Paid from wallet (express)" });
            await this.payments.recordLedger({ appointmentId: appointment.id, type: "HOLD", amountKobo: -amountKobo, note: "Held pending session completion" });
            await this.audit.record({ actorId: user.id, action: "booking.create", entity: "Appointment", entityId: appointment.id });
            await this.notifications.sendAppointmentConfirmed(appointment.id);
            return { appointmentId: appointment.id, authorizationUrl: null, reference };
        }

        const appointment = await this.prisma.client.$transaction(async (tx) => {
            const appt = await tx.appointment.create({
                data: {
                    patientId: user.id,
                    physioId,
                    type: "ASSESSMENT",
                    referredBySpecialistId: expressReferredBy,
                    mode,
                    startsAt,
                    endsAt,
                    status: "PENDING_PAYMENT",
                },
            });
            await tx.payment.create({
                data: {
                    appointmentId: appt.id,
                    amountKobo,
                    walletAmountKobo: walletPortion,
                    status: "PENDING",
                    providerRef: reference,
                    commissionBpsPaid: expressRates.commissionBps,
                    serviceFeeBpsPaid: expressRates.serviceFeeBps,
                    serviceFeeCapKoboPaid: expressRates.serviceFeeCapKobo,
                    videoAddonKoboPaid: expressRates.videoAddonKobo,
                },
            });
            return appt;
        });

        const appUrl = process.env.APP_URL ?? "http://localhost:3000";
        const init = await this.payments.initializeCharge({
            email: user.email,
            amountKobo: paystackAmount,
            currency: "NGN",
            reference,
            callbackUrl: `${appUrl}/app/payments/callback?appointmentId=${appointment.id}`,
            metadata: { appointmentId: appointment.id },
        });

        await this.audit.record({ actorId: user.id, action: "booking.create", entity: "Appointment", entityId: appointment.id });
        return { appointmentId: appointment.id, authorizationUrl: init.authorizationUrl, reference };
    }

    async listAll(user: SessionUser, limit = 50, offset = 0) {
        const appts = await this.prisma.client.appointment.findMany({
            orderBy: { startsAt: "desc" },
            skip: offset,
            take: limit,
            include: {
                patient: { include: { user: true } },
                physio: { include: { user: true } },
                payment: true,
            },
        });
        if (appts.length > 0) {
            await this.audit.record({
                actorId: user.id,
                action: "record.list",
                entity: "Appointment",
                entityId: `offset=${offset}:limit=${limit}`,
            });
        }
        return appts;
    }

    /**
     * Cancel an appointment.
     * - Patient cancels ≥ PATIENT_CANCEL_FREE_HOURS before start → full refund.
     * - Patient cancels < PATIENT_CANCEL_FREE_HOURS before start → no refund.
     * - Physio cancels at any time → full refund to patient.
     */
    async cancel(user: SessionUser, appointmentId: string, reason?: string) {
        const appt = await this.prisma.client.appointment.findUnique({
            where: { id: appointmentId },
            include: { payment: true },
        });
        if (!appt) throw new NotFoundException({ code: "NOT_FOUND", message: "Appointment not found" });

        const isPatient = appt.patientId === user.id;
        const isPhysio = appt.physioId === user.id;
        if (!isPatient && !isPhysio && user.role !== "ADMIN") {
            throw new ForbiddenException({ code: "FORBIDDEN", message: "Not your appointment" });
        }

        if (!["PENDING_PAYMENT", "CONFIRMED"].includes(appt.status)) {
            throw new BadRequestException({ code: "CANNOT_CANCEL", message: "Appointment cannot be cancelled in its current state" });
        }

        const hoursUntilStart = (appt.startsAt.getTime() - Date.now()) / 3_600_000;
        const earlyEnough = hoursUntilStart >= PATIENT_CANCEL_FREE_HOURS;
        const refund = isPhysio || user.role === "ADMIN" || earlyEnough;

        await this.prisma.client.appointment.update({
            where: { id: appointmentId },
            data: {
                status: "CANCELLED",
                cancelledAt: new Date(),
                cancelReason: reason ?? null,
            },
        });

        await this.reminders.cancelSessionReminders(appointmentId);

        await this.audit.record({
            actorId: user.id,
            action: "booking.cancel",
            entity: "Appointment",
            entityId: appointmentId,
        });

        if (refund && appt.payment?.status === "HELD") {
            await this.payments.refund(appointmentId, "Cancellation refund", user.id);
        }

        const cancelledBy = isPhysio ? "physio" : isPatient ? "patient" : "admin";
        void this.notifications.sendAppointmentCancelled(appointmentId, cancelledBy);

        return { cancelled: true, refunded: refund };
    }

    /**
     * Patient opens a dispute within DISPUTE_WINDOW_HOURS after the session.
     * Funds remain held until admin resolves.
     */
    async openDispute(user: SessionUser, appointmentId: string) {
        const appt = await this.prisma.client.appointment.findUnique({
            where: { id: appointmentId },
            include: { payment: true },
        });
        if (!appt) throw new NotFoundException({ code: "NOT_FOUND", message: "Appointment not found" });
        if (appt.patientId !== user.id) {
            throw new ForbiddenException({ code: "FORBIDDEN", message: "Only the patient can open a dispute" });
        }
        if (appt.status !== "COMPLETED") {
            throw new BadRequestException({ code: "CANNOT_DISPUTE", message: "Disputes can only be raised after the session is completed" });
        }

        await this.prisma.client.appointment.update({
            where: { id: appointmentId },
            data: { disputeAt: new Date() },
        });

        await this.audit.record({
            actorId: user.id,
            action: "booking.dispute",
            entity: "Appointment",
            entityId: appointmentId,
        });

        return { disputed: true };
    }

    /**
     * Called by the payments webhook after a successful charge.
     * Confirms the appointment, holds funds, sends notifications.
     */
    async confirmAfterPayment(appointmentId: string, providerRef: string) {
        const appt = await this.prisma.client.appointment.findUnique({
            where: { id: appointmentId },
            include: { payment: true, physio: { include: { user: true } }, patient: { include: { user: true } } },
        });
        if (!appt) return;
        if (appt.status !== "PENDING_PAYMENT") return;

        await this.prisma.client.$transaction(async (tx) => {
            await tx.appointment.update({
                where: { id: appointmentId },
                data: { status: "CONFIRMED" },
            });
            await tx.payment.update({
                where: { appointmentId },
                data: { status: "HELD", providerRef },
            });
        });

        await this.payments.recordLedger({
            appointmentId,
            type: "CHARGE",
            amountKobo: appt.payment!.amountKobo,
            note: `Paystack charge ${providerRef}${appt.payment!.walletAmountKobo > 0 ? ` + ₦${appt.payment!.walletAmountKobo / 100} wallet` : ""}`,
        });
        await this.payments.recordLedger({
            appointmentId,
            type: "HOLD",
            amountKobo: -appt.payment!.amountKobo,
            note: "Held pending session completion",
        });

        // Debit any wallet portion that was reserved at booking time.
        if (appt.payment!.walletAmountKobo > 0) {
            await this.wallet.sessionDebit(appt.patientId, appt.payment!.walletAmountKobo, appointmentId);
        }

        await this.notifications.sendAppointmentConfirmed(appt.id);
    }
}