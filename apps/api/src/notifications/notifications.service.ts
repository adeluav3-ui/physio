import { Injectable, Logger } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { MailService } from "../mail/mail.service.js";
import { PrismaService } from "../prisma/prisma.service.js";

@Injectable()
export class NotificationsService {
    private readonly logger = new Logger(NotificationsService.name);

    constructor(
        private readonly mail: MailService,
        private readonly prisma: PrismaService,
    ) { }

    async sendAppointmentConfirmed(appointmentId: string) {
        const appt = await this.prisma.client.appointment.findUnique({
            where: { id: appointmentId },
            include: {
                patient: { include: { user: { select: { email: true, name: true } } } },
                physio: { include: { user: { select: { email: true, name: true } } } },
            },
        });

        if (!appt) {
            this.logger.warn(`sendAppointmentConfirmed: appointment ${appointmentId} not found`);
            return;
        }

        const patientEmail = appt.patient.user.email;
        const patientName = appt.patient.user.name;
        const physioEmail = appt.physio.user.email;
        const physioName = appt.physio.user.name;

        const startTime = new Date(appt.startsAt);
        const displayDate = startTime.toLocaleDateString("en-NG", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
            timeZone: "Africa/Lagos",
        });
        const displayTime = startTime.toLocaleTimeString("en-NG", {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "Africa/Lagos",
        });

        const icsContent = buildIcs({
            uid: appointmentId,
            start: appt.startsAt,
            end: appt.endsAt,
            summary: `Session with ${physioName}`,
            description: `Your ${appt.mode.toLowerCase()} session on Rehab360.`,
        });

        await this.mail.sendWithIcs(
            patientEmail,
            "Your physiotherapy appointment is confirmed",
            appointmentEmailHtml({
                recipientName: patientName,
                otherPartyRole: "physiotherapist",
                otherPartyName: physioName,
                displayDate,
                displayTime,
                mode: appt.mode,
                appointmentId,
            }),
            appointmentEmailText({
                recipientName: patientName,
                otherPartyRole: "physiotherapist",
                otherPartyName: physioName,
                displayDate,
                displayTime,
                mode: appt.mode,
                appointmentId,
            }),
            icsContent,
        );

        await this.mail.sendWithIcs(
            physioEmail,
            "New appointment confirmed",
            appointmentEmailHtml({
                recipientName: physioName,
                otherPartyRole: "patient",
                otherPartyName: patientName,
                displayDate,
                displayTime,
                mode: appt.mode,
                appointmentId,
            }),
            appointmentEmailText({
                recipientName: physioName,
                otherPartyRole: "patient",
                otherPartyName: patientName,
                displayDate,
                displayTime,
                mode: appt.mode,
                appointmentId,
            }),
            icsContent,
        );

        this.logger.log(`Appointment confirmed emails sent for ${appointmentId}`);
    }

    async sendAppointmentCancelled(appointmentId: string, cancelledBy: "patient" | "physio" | "admin") {
        const appt = await this.prisma.client.appointment.findUnique({
            where: { id: appointmentId },
            include: {
                patient: { include: { user: { select: { email: true, name: true } } } },
                physio: { include: { user: { select: { email: true, name: true } } } },
            },
        });

        if (!appt) {
            this.logger.warn(`sendAppointmentCancelled: appointment ${appointmentId} not found`);
            return;
        }

        const startTime = new Date(appt.startsAt);
        const displayDate = startTime.toLocaleDateString("en-NG", {
            weekday: "long", year: "numeric", month: "long", day: "numeric",
            timeZone: "Africa/Lagos",
        });
        const displayTime = startTime.toLocaleTimeString("en-NG", {
            hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos",
        });

        const appUrl = process.env.APP_URL ?? "http://localhost:3000";
        const { email: patientEmail, name: patientName } = appt.patient.user;
        const { email: physioEmail, name: physioName } = appt.physio.user;

        if (cancelledBy === "physio" || cancelledBy === "admin") {
            await this.mail.sendRaw(
                patientEmail,
                "Your appointment has been cancelled",
                `<p>Hi ${escapeHtml(patientName)},</p>
<p>Your appointment on <strong>${escapeHtml(displayDate)}</strong> at <strong>${escapeHtml(displayTime)} WAT</strong> has been cancelled${cancelledBy === "physio" ? " by your physiotherapist" : " by the Rehab360 team"}.</p>
<p>Your payment will be fully refunded. You can rebook at a convenient time.</p>
<p><a href="${appUrl}/app/book" style="display:inline-block;background:#0f6b4a;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">Book a new appointment</a></p>`,
                `Hi ${patientName},\n\nYour appointment on ${displayDate} at ${displayTime} WAT has been cancelled.\n\nYour payment will be refunded. Rebook: ${appUrl}/app/book`,
            );
        }

        if (cancelledBy === "patient") {
            await this.mail.sendRaw(
                physioEmail,
                "An appointment has been cancelled",
                `<p>Hi ${escapeHtml(physioName)},</p>
<p>Your appointment with <strong>${escapeHtml(patientName)}</strong> on <strong>${escapeHtml(displayDate)}</strong> at <strong>${escapeHtml(displayTime)} WAT</strong> has been cancelled by the patient.</p>
<p><a href="${appUrl}/pro/appointments">View your appointments</a></p>`,
                `Hi ${physioName},\n\nYour appointment with ${patientName} on ${displayDate} at ${displayTime} WAT has been cancelled by the patient.\n\nView appointments: ${appUrl}/pro/appointments`,
            );
        }

        if (cancelledBy === "admin") {
            await this.mail.sendRaw(
                physioEmail,
                "An appointment has been cancelled by admin",
                `<p>Hi ${escapeHtml(physioName)},</p>
<p>Your appointment with <strong>${escapeHtml(patientName)}</strong> on <strong>${escapeHtml(displayDate)}</strong> at <strong>${escapeHtml(displayTime)} WAT</strong> has been cancelled by the Rehab360 team.</p>
<p>If you have questions, please contact support.</p>`,
                `Hi ${physioName},\n\nYour appointment with ${patientName} on ${displayDate} at ${displayTime} WAT has been cancelled by admin.`,
            );
        }

        this.logger.log(`Appointment cancelled emails sent for ${appointmentId} (by ${cancelledBy})`);
    }

    @OnEvent("exercise.pain-alert")
    async onExercisePainAlert(payload: {
        patientId: string;
        patientName: string;
        physioEmail: string;
        physioName: string;
        feel?: string;
        painAfter?: number;
    }) {
        const appUrl = process.env.APP_URL ?? "http://localhost:3000";
        const feel = payload.feel ?? "painful";
        const score = payload.painAfter !== undefined ? ` (${payload.painAfter}/10)` : "";
        await this.mail.sendRaw(
            payload.physioEmail,
            `Pain alert: ${payload.patientName} reported ${feel} during exercise`,
            `<p>Hi ${escapeHtml(payload.physioName)},</p>
<p>${escapeHtml(payload.patientName)} reported <strong>${escapeHtml(feel)}</strong>${score} after completing an exercise in their home programme.</p>
<p>You may want to <a href="${appUrl}/pro/patients">review their plan</a> and check in with them.</p>`,
            `Hi ${payload.physioName},\n\n${payload.patientName} reported ${feel}${score} after a home exercise.\n\nCheck their plan: ${appUrl}/pro/patients`,
        );
    }

    @OnEvent("message.sent")
    async onMessageSent(payload: {
        threadId: string;
        messageId: string;
        senderId: string;
        recipientId: string;
        isPatientSender: boolean;
    }) {
        // Only notify once per sender per hour to avoid flooding — if they sent another
        // message in this thread within the last hour, the recipient was already notified.
        const oneHourAgo = new Date(Date.now() - 60 * 60_000);
        const recentCount = await this.prisma.client.message.count({
            where: {
                threadId: payload.threadId,
                senderId: payload.senderId,
                sentAt: { gte: oneHourAgo },
                id: { not: payload.messageId },
            },
        });
        if (recentCount > 0) return;

        const [recipient, sender] = await Promise.all([
            this.prisma.client.user.findUnique({
                where: { id: payload.recipientId },
                select: { email: true, name: true },
            }),
            this.prisma.client.user.findUnique({
                where: { id: payload.senderId },
                select: { name: true },
            }),
        ]);
        if (!recipient || !sender) return;

        const appUrl = process.env.APP_URL ?? "http://localhost:3000";
        const threadUrl = payload.isPatientSender
            ? `${appUrl}/pro/messages/${payload.threadId}`
            : `${appUrl}/app/messages/${payload.threadId}`;

        await this.mail.sendRaw(
            recipient.email,
            `New message from ${sender.name}`,
            `<p>Hi ${escapeHtml(recipient.name)},</p>
<p><strong>${escapeHtml(sender.name)}</strong> has sent you a message on Rehab360.</p>
<p><a href="${threadUrl}" style="display:inline-block;background:#0f6b4a;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">Read the message</a></p>`,
            `Hi ${recipient.name},\n\n${sender.name} has sent you a message on Rehab360.\n\nRead it here: ${threadUrl}`,
        );
    }

    @OnEvent("review.created")
    async onReviewCreated(payload: {
        reviewId: string;
        appointmentId: string;
        physioId: string;
        patientId: string;
        rating: number;
    }) {
        const physio = await this.prisma.client.physioProfile.findUnique({
            where: { userId: payload.physioId },
            include: { user: { select: { email: true, name: true } } },
        });
        if (!physio) return;

        const stars = "★".repeat(payload.rating) + "☆".repeat(5 - payload.rating);
        const appUrl = process.env.APP_URL ?? "http://localhost:3000";
        await this.mail.sendRaw(
            physio.user.email,
            "A patient has left you a review",
            `<p>Hi ${escapeHtml(physio.user.name)},</p>
<p>A patient has rated their session with you: <strong>${stars}</strong> (${payload.rating}/5)</p>
<p><a href="${appUrl}/pro/reviews">View your reviews</a></p>`,
            `Hi ${physio.user.name},\n\nA patient rated their session: ${payload.rating}/5\n\nView reviews: ${appUrl}/pro/reviews`,
        );
    }

    @OnEvent("session.completed")
    async onSessionCompleted(payload: { appointmentId: string }) {
        const appt = await this.prisma.client.appointment.findUnique({
            where: { id: payload.appointmentId },
            include: {
                patient: { include: { user: { select: { email: true, name: true } } } },
                physio: { include: { user: { select: { email: true, name: true } } } },
            },
        });
        if (!appt) return;

        const appUrl = process.env.APP_URL ?? "http://localhost:3000";
        const patientFeedbackUrl = `${appUrl}/app/session/${payload.appointmentId}/feedback`;
        const physioFeedbackUrl = `${appUrl}/pro/session/${payload.appointmentId}/feedback`;

        await Promise.all([
            this.mail.sendRaw(
                appt.patient.user.email,
                "Your session is complete — how did it go?",
                `<p>Hi ${escapeHtml(appt.patient.user.name)},</p>
<p>Your physiotherapy session has been completed. We hope it went well!</p>
<p>As part of our pilot programme, we'd love to hear how the session went. It only takes a minute and helps us serve you better.</p>
<p><a href="${patientFeedbackUrl}" style="display:inline-block;background:#0f6b4a;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">Share your feedback</a></p>`,
                `Hi ${appt.patient.user.name},\n\nYour session is complete. We'd love your feedback on the session:\n${patientFeedbackUrl}`,
            ),
            this.mail.sendRaw(
                appt.physio.user.email,
                "Session complete — tell us how it went",
                `<p>Hi ${escapeHtml(appt.physio.user.name)},</p>
<p>Your session has been completed. As part of our pilot, we're gathering feedback from all participants.</p>
<p>Please take a moment to share how the session went from your side — it helps us improve the platform.</p>
<p><a href="${physioFeedbackUrl}" style="display:inline-block;background:#0f6b4a;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">Share your feedback</a></p>`,
                `Hi ${appt.physio.user.name},\n\nYour session is complete. Please share your feedback:\n${physioFeedbackUrl}`,
            ),
        ]);
    }

    @OnEvent("package.purchased")
    async onPackagePurchased(payload: {
        packageId: string;
        patientId: string;
        physioId: string;
        size: number;
        priceKobo: number;
    }) {
        const [patient, physio] = await Promise.all([
            this.prisma.client.patientProfile.findUnique({
                where: { userId: payload.patientId },
                include: { user: { select: { email: true, name: true } } },
            }),
            this.prisma.client.physioProfile.findUnique({
                where: { userId: payload.physioId },
                include: { user: { select: { name: true } } },
            }),
        ]);
        if (!patient || !physio) return;

        const appUrl = process.env.APP_URL ?? "http://localhost:3000";
        const amount = `₦${(payload.priceKobo / 100).toLocaleString("en-NG")}`;
        await this.mail.sendRaw(
            patient.user.email,
            `Package confirmed: ${payload.size} sessions with ${physio.user.name}`,
            `<p>Hi ${escapeHtml(patient.user.name)},</p>
<p>Your package of <strong>${payload.size} sessions</strong> with <strong>${escapeHtml(physio.user.name)}</strong> has been confirmed.</p>
<p><strong>Total paid:</strong> ${amount}</p>
<p>You can book your sessions from your appointments page.</p>
<p><a href="${appUrl}/app/appointments" style="display:inline-block;background:#0f6b4a;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">Book a session</a></p>`,
            `Hi ${patient.user.name},\n\nYour ${payload.size}-session package with ${physio.user.name} is confirmed. Total: ${amount}\n\nBook sessions: ${appUrl}/app/appointments`,
        );
    }

    @OnEvent("referral.sent")
    async onReferralSent(payload: {
        referralId: string;
        fromProfessionalId: string;
        toProfessionalId: string | null;
        patientId: string;
        toDiscipline: string;
        urgency: string;
    }) {
        const appUrl = process.env.APP_URL ?? "http://localhost:3000";

        // Email the patient — they need to consent before anything is shared
        const patient = await this.prisma.client.patientProfile.findUnique({
            where: { userId: payload.patientId },
            include: { user: { select: { email: true, name: true } } },
        });
        if (patient) {
            const disciplineLabel = payload.toDiscipline.replace(/_/g, " ").toLowerCase();
            await this.mail.sendRaw(
                patient.user.email,
                "Your specialist has referred you",
                `<p>Hi ${escapeHtml(patient.user.name)},</p>
<p>Your physiotherapist has referred you to a ${escapeHtml(disciplineLabel)} specialist.</p>
<p>Your consent is needed before any of your information is shared. Please review the referral and choose whether to proceed.</p>
<p><a href="${appUrl}/app/referrals" style="display:inline-block;background:#0f6b4a;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">Review referral</a></p>`,
                `Hi ${patient.user.name},\n\nYou have been referred to a ${disciplineLabel} specialist. Your consent is needed.\n\nReview: ${appUrl}/app/referrals`,
            );
        }

        // If a specific receiver is named, notify them too
        if (payload.toProfessionalId) {
            const receiver = await this.prisma.client.physioProfile.findUnique({
                where: { userId: payload.toProfessionalId },
                include: { user: { select: { email: true, name: true } } },
            });
            if (receiver) {
                await this.mail.sendRaw(
                    receiver.user.email,
                    "You have received a referral",
                    `<p>Hi ${escapeHtml(receiver.user.name)},</p>
<p>A colleague has referred a patient to you. The patient must consent before you can view the details.</p>
<p><a href="${appUrl}/pro/referrals">View referrals</a></p>`,
                    `Hi ${receiver.user.name},\n\nA referral is waiting for you at ${appUrl}/pro/referrals`,
                );
            }
        }
    }

    @OnEvent("referral.patient-consented")
    async onReferralPatientConsented(payload: {
        referralId: string;
        toProfessionalId: string | null;
        fromProfessionalId: string;
        patientId: string;
        toDiscipline: string;
    }) {
        if (!payload.toProfessionalId) return; // no named receiver to notify

        const appUrl = process.env.APP_URL ?? "http://localhost:3000";
        const receiver = await this.prisma.client.physioProfile.findUnique({
            where: { userId: payload.toProfessionalId },
            include: { user: { select: { email: true, name: true } } },
        });
        if (!receiver) return;

        await this.mail.sendRaw(
            receiver.user.email,
            "Patient has consented — referral packet is ready",
            `<p>Hi ${escapeHtml(receiver.user.name)},</p>
<p>The patient has consented to sharing their information. You can now review the referral packet and accept or decline.</p>
<p><a href="${appUrl}/pro/referrals" style="display:inline-block;background:#0f6b4a;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">Open referral</a></p>`,
            `Hi ${receiver.user.name},\n\nThe patient has consented. Review the referral: ${appUrl}/pro/referrals`,
        );
    }

    @OnEvent("referral.responded")
    async onReferralResponded(payload: {
        referralId: string;
        fromProfessionalId: string;
        receiverProfessionalId: string;
        patientId: string;
        decision: string;
        reason?: string;
    }) {
        const appUrl = process.env.APP_URL ?? "http://localhost:3000";
        const sender = await this.prisma.client.physioProfile.findUnique({
            where: { userId: payload.fromProfessionalId },
            include: { user: { select: { email: true, name: true } } },
        });
        if (!sender) return;

        if (payload.decision === "ACCEPTED") {
            await this.mail.sendRaw(
                sender.user.email,
                "Your referral has been accepted",
                `<p>Hi ${escapeHtml(sender.user.name)},</p>
<p>The specialist has accepted your referral. The patient can now book their first appointment.</p>
<p><a href="${appUrl}/pro/referrals">View referral</a></p>`,
                `Hi ${sender.user.name},\n\nYour referral was accepted. ${appUrl}/pro/referrals`,
            );
        } else {
            const reasonLine = payload.reason
                ? `<p style="color:#6b7280;font-size:14px;">Reason: ${escapeHtml(payload.reason)}</p>`
                : "";
            await this.mail.sendRaw(
                sender.user.email,
                "Your referral was declined",
                `<p>Hi ${escapeHtml(sender.user.name)},</p>
<p>The specialist has declined your referral.</p>
${reasonLine}
<p>You may refer to another specialist from your referrals page.</p>
<p><a href="${appUrl}/pro/referrals">View referrals</a></p>`,
                `Hi ${sender.user.name},\n\nYour referral was declined${payload.reason ? `: ${payload.reason}` : ""}.\n\nView referrals: ${appUrl}/pro/referrals`,
            );
        }
    }

    @OnEvent("referral.stalled")
    async onReferralStalled(payload: { referralId: string; fromProfessionalId: string }) {
        const appUrl = process.env.APP_URL ?? "http://localhost:3000";
        const sender = await this.prisma.client.physioProfile.findUnique({
            where: { userId: payload.fromProfessionalId },
            include: { user: { select: { email: true, name: true } } },
        });
        if (!sender) return;

        await this.mail.sendRaw(
            sender.user.email,
            "A referral has expired with no response",
            `<p>Hi ${escapeHtml(sender.user.name)},</p>
<p>A referral you sent has expired because no response was received within the expected time.</p>
<p>You may send a new referral if the patient still needs specialist care.</p>
<p><a href="${appUrl}/pro/referrals">View referrals</a></p>`,
            `Hi ${sender.user.name},\n\nA referral expired with no response. View referrals: ${appUrl}/pro/referrals`,
        );
    }

    @OnEvent("patient-summary.approved")
    async onPatientSummaryApproved(payload: { appointmentId: string; patientId: string }) {
        const patient = await this.prisma.client.patientProfile.findUnique({
            where: { userId: payload.patientId },
            include: { user: { select: { email: true, name: true } } },
        });
        if (!patient) return;

        const appUrl = process.env.APP_URL ?? "http://localhost:3000";
        await this.mail.sendRaw(
            patient.user.email,
            "Your session summary is ready",
            `<p>Hi ${escapeHtml(patient.user.name)},</p>
<p>Your professional has shared a summary of your recent session.</p>
<p><a href="${appUrl}/app/appointments/${payload.appointmentId}/summary" style="display:inline-block;background:#0f6b4a;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">Read your summary</a></p>`,
            `Hi ${patient.user.name},\n\nYour professional has shared a summary of your recent session.\n\nRead it here: ${appUrl}/app/appointments/${payload.appointmentId}/summary`,
        );
        this.logger.log(`Patient summary email sent for appointment ${payload.appointmentId}`);
    }

    @OnEvent("message.red-flag")
    async onMessageRedFlag(payload: {
        threadId: string;
        messageId: string;
        patientId: string;
        physioId: string;
        body: string;
    }) {
        const physio = await this.prisma.client.physioProfile.findUnique({
            where: { userId: payload.physioId },
            include: { user: { select: { email: true, name: true } } },
        });
        if (!physio) return;

        const appUrl = process.env.APP_URL ?? "http://localhost:3000";
        await this.mail.sendRaw(
            physio.user.email,
            "Urgent: patient may need immediate help",
            `<p>Hi ${escapeHtml(physio.user.name)},</p>
<p style="color:#b91c1c;font-weight:600;">A patient has sent a message that may indicate a medical emergency.</p>
<p>Please check their message and follow up immediately.</p>
<p style="font-size:13px;color:#6b7280;">If this is a life-threatening emergency, the patient should contact emergency services.</p>
<p><a href="${appUrl}/pro/messages/${payload.threadId}" style="display:inline-block;background:#b91c1c;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">Open message thread</a></p>`,
            `Hi ${physio.user.name},\n\nA patient may need urgent help. Review their message: ${appUrl}/pro/messages/${payload.threadId}\n\nIf life-threatening: advise patient to call emergency services.`,
        );
        this.logger.warn(`Red-flag message in thread ${payload.threadId}`);
    }

    @OnEvent("program.discharged")
    async onProgramDischarged(payload: { programId: string; patientId: string; physioId: string }) {
        const patient = await this.prisma.client.patientProfile.findUnique({
            where: { userId: payload.patientId },
            include: { user: { select: { email: true, name: true } } },
        });
        if (!patient) return;

        const appUrl = process.env.APP_URL ?? "http://localhost:3000";
        await this.mail.sendRaw(
            patient.user.email,
            "Your programme has been completed",
            `<p>Hi ${escapeHtml(patient.user.name)},</p>
<p>Your physiotherapist has completed your rehabilitation programme and prepared a discharge summary for you.</p>
<p><a href="${appUrl}/app/plan" style="display:inline-block;background:#0f6b4a;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">View your discharge summary</a></p>`,
            `Hi ${patient.user.name},\n\nYour rehabilitation programme is complete. Your physiotherapist has prepared a discharge summary.\n\nView it here: ${appUrl}/app/plan`,
        );
    }

    @OnEvent("program.send")
    async onProgramSend(payload: { programId: string; patientId: string }) {
        const patient = await this.prisma.client.patientProfile.findUnique({
            where: { userId: payload.patientId },
            include: { user: { select: { email: true, name: true } } },
        });
        if (!patient) return;

        const appUrl = process.env.APP_URL ?? "http://localhost:3000";
        await this.mail.sendRaw(
            patient.user.email,
            "Your exercise plan has been updated",
            `<p>Hi ${escapeHtml(patient.user.name)},</p>
<p>Your physiotherapist has updated your exercise plan.</p>
<p><a href="${appUrl}/app/plan" style="display:inline-block;background:#0f6b4a;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">View your plan</a></p>`,
            `Hi ${patient.user.name},\n\nYour exercise plan has been updated.\n\nView it here: ${appUrl}/app/plan`,
        );
    }
}

interface EmailParams {
    recipientName: string;
    otherPartyRole: string;
    otherPartyName: string;
    displayDate: string;
    displayTime: string;
    mode: string;
    appointmentId: string;
}

function escapeHtml(s: string) {
    return s.replace(/[&<>"']/g, (c) =>
        ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
    );
}

function appointmentEmailHtml(p: EmailParams): string {
    const joinLine =
        p.mode === "VIDEO"
            ? `<p>To join via video, go to your <a href="/app/appointments/${p.appointmentId}" style="color:#0f6b4a;">appointments page</a> and click <strong>Join session</strong> when it is time.</p>`
            : `<p>This is an in-person session. Your ${escapeHtml(p.otherPartyRole)} will contact you with the location details.</p>`;

    return `<p>Hi ${escapeHtml(p.recipientName)},</p>
<p>Your appointment with ${escapeHtml(p.otherPartyRole)} <strong>${escapeHtml(p.otherPartyName)}</strong> has been confirmed.</p>
<table style="border-collapse:collapse;margin:16px 0;width:100%;">
  <tr>
    <td style="padding:8px 12px;background:#f9fafb;border:1px solid #e5e7eb;font-weight:600;width:80px;">Date</td>
    <td style="padding:8px 12px;border:1px solid #e5e7eb;">${escapeHtml(p.displayDate)}</td>
  </tr>
  <tr>
    <td style="padding:8px 12px;background:#f9fafb;border:1px solid #e5e7eb;font-weight:600;">Time</td>
    <td style="padding:8px 12px;border:1px solid #e5e7eb;">${escapeHtml(p.displayTime)} WAT</td>
  </tr>
</table>
${joinLine}
<p style="font-size:13px;color:#6b7280;">If you need to cancel or reschedule, please do so at least 24 hours in advance.</p>`;
}

function buildIcs(opts: { uid: string; start: Date; end: Date; summary: string; description: string }): string {
    const fmt = (d: Date) =>
        d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
    return [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Rehab360//Rehab360//EN",
        "BEGIN:VEVENT",
        `UID:${opts.uid}@rehab360.com.ng`,
        `DTSTART:${fmt(opts.start)}`,
        `DTEND:${fmt(opts.end)}`,
        `SUMMARY:${opts.summary}`,
        `DESCRIPTION:${opts.description}`,
        "END:VEVENT",
        "END:VCALENDAR",
    ].join("\r\n");
}

function appointmentEmailText(p: EmailParams): string {
    const joinLine =
        p.mode === "VIDEO"
            ? `To join via video, visit /app/appointments/${p.appointmentId} and click "Join session" when it is time.`
            : `This is an in-person session. Your ${p.otherPartyRole} will contact you with the location details.`;

    return `Hi ${p.recipientName},

Your appointment with ${p.otherPartyRole} ${p.otherPartyName} has been confirmed.

Date: ${p.displayDate}
Time: ${p.displayTime} WAT

${joinLine}

If you need to cancel or reschedule, please do so at least 24 hours in advance.`;
}
