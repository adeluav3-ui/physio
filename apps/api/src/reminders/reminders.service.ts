import { Injectable, Logger } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import { JOB_EXERCISE_LINK_CHECK, JOB_INACTIVITY_NUDGE, JOB_NO_SHOW_SWEEP, JOB_PAYMENT_RELEASE, JOB_REFERRAL_STALL, JOB_SESSION_REMINDER, REMINDERS_QUEUE } from "./reminders.constants.js";

@Injectable()
export class RemindersService {
    private readonly logger = new Logger(RemindersService.name);

    constructor(@InjectQueue(REMINDERS_QUEUE) private readonly queue: Queue) {}

    /** Register (or upsert) the daily inactivity-nudge repeatable job. */
    async scheduleInactivityNudge() {
        try {
            await this.queue.add(
                JOB_INACTIVITY_NUDGE,
                {},
                {
                    jobId: "inactivity-nudge-daily",
                    repeat: { every: 24 * 60 * 60 * 1000 },
                    removeOnComplete: true,
                    removeOnFail: 50,
                },
            );
        } catch (err) {
            this.logger.warn(`Could not register inactivity nudge job: ${(err as Error).message}`);
        }
    }

    async scheduleReferralStallCheck() {
        try {
            await this.queue.add(
                JOB_REFERRAL_STALL,
                {},
                {
                    jobId: "referral-stall-daily",
                    repeat: { every: 24 * 60 * 60 * 1000 },
                    removeOnComplete: true,
                    removeOnFail: 50,
                },
            );
        } catch (err) {
            this.logger.warn(`Could not register referral stall job: ${(err as Error).message}`);
        }
    }

    async schedulePaymentRelease(appointmentId: string, delayMs: number) {
        try {
            await this.queue.add(
                JOB_PAYMENT_RELEASE,
                { appointmentId },
                {
                    jobId: `payment-release-${appointmentId}`,
                    delay: delayMs,
                    removeOnComplete: true,
                    removeOnFail: 50,
                },
            );
        } catch (err) {
            this.logger.warn(`Could not schedule payment release for ${appointmentId}: ${(err as Error).message}`);
        }
    }

    /** Every 3 hours: email specialists about exercise links with nothing done for 2 days. */
    async scheduleExerciseLinkCheck() {
        try {
            await this.queue.add(
                JOB_EXERCISE_LINK_CHECK,
                {},
                {
                    jobId: "exercise-link-check",
                    repeat: { every: 3 * 60 * 60 * 1000 },
                    removeOnComplete: true,
                    removeOnFail: 50,
                },
            );
        } catch (err) {
            this.logger.warn(`Could not register exercise link check job: ${(err as Error).message}`);
        }
    }

    async scheduleNoShowSweep() {
        try {
            await this.queue.add(
                JOB_NO_SHOW_SWEEP,
                {},
                {
                    jobId: "no-show-sweep",
                    repeat: { every: 30 * 60 * 1000 }, // every 30 minutes
                    removeOnComplete: true,
                    removeOnFail: 50,
                },
            );
        } catch (err) {
            this.logger.warn(`Could not register no-show sweep job: ${(err as Error).message}`);
        }
    }

    async cancelSessionReminders(appointmentId: string) {
        const offsets = [24 * 60, 60] as const;
        for (const minutesBefore of offsets) {
            try {
                await this.queue.remove(`${appointmentId}-${minutesBefore}m`);
            } catch {
                // Job may have already fired or never been scheduled — not an error.
            }
        }
    }

    async scheduleSessionReminder(appointmentId: string, startsAt: Date) {
        const offsets = [24 * 60, 60] as const;
        for (const minutesBefore of offsets) {
            const delay = startsAt.getTime() - minutesBefore * 60_000 - Date.now();
            if (delay <= 0) continue;
            try {
                await this.queue.add(
                    JOB_SESSION_REMINDER,
                    { appointmentId, minutesBefore },
                    {
                        // Deterministic ID prevents duplicate jobs on cold-start reschedule.
                        jobId: `${appointmentId}-${minutesBefore}m`,
                        delay,
                        removeOnComplete: true,
                        removeOnFail: 100,
                    },
                );
            } catch (err) {
                this.logger.warn(
                    `Could not schedule ${minutesBefore}m reminder for ${appointmentId} — Redis may be down: ${(err as Error).message}`,
                );
            }
        }
    }
}
