import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import { Job } from "bullmq";
import { INACTIVITY_NUDGE_DAYS, SESSION_HARD_END_MIN } from "@physio/shared";
import { PrismaService } from "../prisma/prisma.service.js";
import { MailService } from "../mail/mail.service.js";
import { PaymentsService } from "../payments/payments.service.js";
import { ReferralsService } from "../referrals/referrals.service.js";
import { ExerciseLinksService } from "../exercise-links/exercise-links.service.js";
import { JOB_EXERCISE_LINK_CHECK, JOB_INACTIVITY_NUDGE, JOB_NO_SHOW_SWEEP, JOB_PAYMENT_RELEASE, JOB_REFERRAL_STALL, JOB_SESSION_REMINDER, REMINDERS_QUEUE } from "./reminders.constants.js";

@Processor(REMINDERS_QUEUE)
export class RemindersProcessor extends WorkerHost {
    private readonly logger = new Logger(RemindersProcessor.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly mail: MailService,
        private readonly payments: PaymentsService,
        private readonly referrals: ReferralsService,
        private readonly exerciseLinks: ExerciseLinksService,
    ) {
        super();
    }

    async process(job: Job): Promise<void> {
        if (job.name === JOB_SESSION_REMINDER) {
            await this.handleSessionReminder(job as Job<{ appointmentId: string; minutesBefore: number }>);
        } else if (job.name === JOB_INACTIVITY_NUDGE) {
            await this.handleInactivityNudge();
        } else if (job.name === JOB_PAYMENT_RELEASE) {
            await this.handlePaymentRelease(job as Job<{ appointmentId: string }>);
        } else if (job.name === JOB_REFERRAL_STALL) {
            await this.handleReferralStall();
        } else if (job.name === JOB_NO_SHOW_SWEEP) {
            await this.handleNoShowSweep();
        } else if (job.name === JOB_EXERCISE_LINK_CHECK) {
            await this.exerciseLinks.notifyInactive();
        }
    }

    private async handleReferralStall() {
        const count = await this.referrals.markStalled();
        this.logger.log(`Referral stall check: expired ${count} referral(s)`);
    }

    private async handleNoShowSweep() {
        const now = new Date();
        const cutoff = new Date(Date.now() - SESSION_HARD_END_MIN * 60_000);

        // CONFIRMED appointments past their session window → both parties no-showed, refund patient.
        // IN_PROGRESS appointments are intentionally excluded: the session was joined and
        // the physio must sign the SOAP note to complete it. Auto-completing would release
        // funds before the note is signed, which is incorrect.
        const missed = await this.prisma.client.appointment.findMany({
            where: { status: "CONFIRMED", endsAt: { lt: cutoff } },
            select: { id: true },
        });
        let refunded = 0;
        for (const appt of missed) {
            await this.payments.refund(appt.id, "No-show: session missed by both parties", null);
            refunded++;
        }
        if (refunded > 0) {
            this.logger.log(`No-show sweep: refunded ${refunded} no-show appointment(s)`);
        }

        // PENDING_PAYMENT appointments whose slot has already started → payment never arrived,
        // cancel silently (no money was captured so no refund is needed).
        const stalePending = await this.prisma.client.appointment.findMany({
            where: { status: "PENDING_PAYMENT", startsAt: { lt: now } },
            select: { id: true },
        });
        if (stalePending.length > 0) {
            await this.prisma.client.appointment.updateMany({
                where: { id: { in: stalePending.map((a) => a.id) } },
                data: { status: "CANCELLED", cancelReason: "Payment not received before session time" },
            });
            this.logger.log(`No-show sweep: cancelled ${stalePending.length} stale PENDING_PAYMENT appointment(s)`);
        }
    }

    private async handlePaymentRelease(job: Job<{ appointmentId: string }>) {
        await this.payments.releaseToPhysio(job.data.appointmentId);
        this.logger.log(`Payment released for appointment ${job.data.appointmentId}`);
    }

    private async handleSessionReminder(job: Job<{ appointmentId: string; minutesBefore: number }>) {
        const appt = await this.prisma.client.appointment.findUnique({
            where: { id: job.data.appointmentId },
            include: {
                patient: { include: { user: true } },
                physio: { include: { user: true } },
            },
        });
        if (!appt || appt.status !== "CONFIRMED") return;

        const when = appt.startsAt.toLocaleString("en-NG", {
            weekday: "short",
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
        });

        await this.mail.sendRaw(
            appt.patient.user.email,
            `Reminder: physio session ${when}`,
            `<p>Your session with ${appt.physio.user.name} is in ${job.data.minutesBefore} minutes.</p>`,
            `Reminder: your session with ${appt.physio.user.name} starts ${when}.`,
        );
        await this.mail.sendRaw(
            appt.physio.user.email,
            `Reminder: session with ${appt.patient.user.name} ${when}`,
            `<p>Your session with ${appt.patient.user.name} is in ${job.data.minutesBefore} minutes.</p>`,
            `Reminder: session with ${appt.patient.user.name} starts ${when}.`,
        );
        this.logger.log(`Reminder sent for appointment ${appt.id} (${job.data.minutesBefore}m)`);
    }

    private async handleInactivityNudge() {
        const cutoff = new Date(Date.now() - INACTIVITY_NUDGE_DAYS * 24 * 3600 * 1000);
        const appUrl = process.env.APP_URL ?? "http://localhost:3000";

        // Find patients who have an active program but no exercise log since cutoff.
        const programs = await this.prisma.client.program.findMany({
            where: {
                endsAt: null,
                items: { some: {} },
            },
            include: {
                patient: { include: { user: { select: { email: true, name: true } } } },
                items: {
                    include: {
                        logs: {
                            where: { date: { gte: cutoff } },
                            take: 1,
                        },
                    },
                    take: 1,
                },
            },
        });

        let nudged = 0;
        for (const prog of programs) {
            const hasRecentLog = prog.items.some((item) => item.logs.length > 0);
            if (!hasRecentLog) {
                await this.mail.sendRaw(
                    prog.patient.user.email,
                    "Keep going — your exercises are waiting",
                    `<p>Hi ${prog.patient.user.name},</p>
<p>It looks like you have not done your exercises for a few days. Your plan is still there whenever you are ready.</p>
<p><a href="${appUrl}/app/plan">Open your plan</a></p>`,
                    `Hi ${prog.patient.user.name},\n\nYour exercises are waiting. Open your plan: ${appUrl}/app/plan`,
                );
                nudged++;
            }
        }
        this.logger.log(`Inactivity nudge: sent ${nudged} email(s)`);
    }
}
