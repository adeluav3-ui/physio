import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Resend } from "resend";
import { BRAND } from "@physio/shared";

@Injectable()
export class MailService {
    private readonly logger = new Logger(MailService.name);
    private readonly resend: Resend | null;
    private readonly from: string;
    private readonly appUrl: string;

    constructor(config: ConfigService) {
        const key = config.get<string>("RESEND_API_KEY");
        const isPlaceholder = !key || key.startsWith("placeholder");
        if (isPlaceholder) {
            this.logger.warn("RESEND_API_KEY is a placeholder — email delivery disabled");
        }
        this.resend = isPlaceholder ? null : new Resend(key!);
        this.from = config.get<string>("EMAIL_FROM") ?? BRAND.emailFrom;
        this.appUrl = config.get<string>("APP_URL") ?? "http://localhost:3000";
    }

    private wrapHtml(content: string): string {
        return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:32px 16px;">
  <tr><td align="center">
    <table cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;">
      <tr>
        <td style="background:#0f6b4a;padding:20px 28px;border-radius:8px 8px 0 0;">
          <span style="color:#fff;font-size:20px;font-weight:700;letter-spacing:-0.3px;">Rehab360</span>
        </td>
      </tr>
      <tr>
        <td style="background:#fff;padding:28px;border:1px solid #e5e7eb;border-top:0;font-size:15px;color:#111827;line-height:1.6;">
          ${content}
        </td>
      </tr>
      <tr>
        <td style="background:#f9fafb;padding:16px 28px;border:1px solid #e5e7eb;border-top:0;border-radius:0 0 8px 8px;">
          <p style="margin:0;font-size:12px;color:#6b7280;line-height:1.5;">
            Rehab360 &mdash; <a href="https://rehab360.com.ng" style="color:#0f6b4a;text-decoration:none;">rehab360.com.ng</a><br>
            If you did not expect this email, you can safely ignore it.
          </p>
        </td>
      </tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
    }

    private async send(to: string, subject: string, html: string, text: string) {
        if (!this.resend) {
            this.logger.warn(`Email delivery disabled — skipping to ${to}: ${subject}`);
            return;
        }
        try {
            await this.resend.emails.send({
                from: this.from,
                to,
                subject,
                html: this.wrapHtml(html),
                text,
            });
        } catch (err) {
            // Never let mail failure break a request — log and continue.
            this.logger.error(`Failed to send email to ${to}: ${(err as Error).message}`);
        }
    }

    async sendRaw(to: string, subject: string, html: string, text: string) {
        return this.send(to, subject, html, text);
    }

    async sendWithIcs(to: string, subject: string, html: string, text: string, icsContent: string) {
        if (!this.resend) {
            this.logger.warn(`Email delivery disabled — skipping to ${to}: ${subject}`);
            return;
        }
        try {
            await this.resend.emails.send({
                from: this.from,
                to,
                subject,
                html: this.wrapHtml(html),
                text,
                attachments: [{
                    filename: "appointment.ics",
                    content: Buffer.from(icsContent).toString("base64"),
                }],
            });
        } catch (err) {
            this.logger.error(`Failed to send email to ${to}: ${(err as Error).message}`);
        }
    }

    async sendEmailVerification(email: string, name: string, otp: string) {
        await this.send(
            email,
            "Your Rehab360 verification code",
            `<p>Hi ${escapeHtml(name)},</p>
<p>Use this code to verify your Rehab360 account:</p>
<div style="background:#f0fdf4;border:2px solid #0f6b4a;border-radius:10px;padding:24px;text-align:center;margin:20px 0;">
  <span style="font-size:40px;font-weight:700;letter-spacing:10px;color:#0f6b4a;">${otp}</span>
</div>
<p style="font-size:13px;color:#6b7280;">This code expires in 10 minutes. If you did not create a Rehab360 account, please ignore this email.</p>`,
            `Hi ${name},\n\nYour Rehab360 verification code is: ${otp}\n\nThis code expires in 10 minutes.`,
        );
    }

    async sendPasswordReset(email: string, name: string, token: string) {
        const url = `${this.appUrl}/auth/reset?token=${encodeURIComponent(token)}`;
        await this.send(
            email,
            "Reset your Rehab360 password",
            `<p>Hi ${escapeHtml(name)},</p>
<p>Use this link to set a new password. It expires in 1 hour.</p>
<p><a href="${url}" style="display:inline-block;background:#0f6b4a;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">Reset password</a></p>
<p style="font-size:13px;color:#6b7280;">If you did not request a password reset, please ignore this email.</p>`,
            `Hi ${name},\n\nReset your password: ${url}\n\nThis link expires in 1 hour.`,
        );
    }

    /**
     * Sent once the email address is confirmed. For professionals this says where
     * their application stands: confirming an email is NOT a licence approval,
     * and they cannot be booked until an admin verifies their credentials.
     */
    async sendWelcome(email: string, name: string, role: string, licence: PhysioLicenceStage = "NOT_SUBMITTED") {
        const btn = (url: string, label: string) =>
            `<p><a href="${url}" style="display:inline-block;background:#0f6b4a;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">${escapeHtml(label)}</a></p>`;
        const hi = `<p>Hi ${escapeHtml(name)},</p>`;

        if (role !== "PHYSIO") {
            const url = `${this.appUrl}/app`;
            await this.send(
                email,
                `Welcome to Rehab360, ${name}`,
                `${hi}
<p>Your email address is confirmed and your Rehab360 account is ready to use.</p>
<p>Start your intake to tell us about your problem, and we will match you to the right specialist.</p>
${btn(url, "Get started")}`,
                `Hi ${name},\n\nYour email address is confirmed and your Rehab360 account is ready to use.\n\nStart your intake: ${url}`,
            );
            return;
        }

        const url = `${this.appUrl}/pro`;
        if (licence === "VERIFIED") {
            await this.send(
                email,
                `Welcome to Rehab360, ${name}`,
                `${hi}
<p>Your email address is confirmed and your licence has already been verified, so you can start seeing patients.</p>
${btn(url, "Go to your dashboard")}`,
                `Hi ${name},\n\nYour email address is confirmed and your licence is verified. Go to your dashboard: ${url}`,
            );
            return;
        }

        const status = licence === "UNDER_REVIEW"
            ? {
                html: `<p>We have received your licence and credentials. Our team is reviewing them now.</p>
<p><strong>Your account has not been approved yet.</strong> Patients cannot book you until the review is complete. We will email you as soon as a decision is made.</p>
<p>In the meantime you can log in to complete your profile and set your availability.</p>`,
                text: "We have received your licence and credentials and our team is reviewing them. Your account has not been approved yet: patients cannot book you until the review is complete. We will email you as soon as a decision is made.",
                label: "Go to your dashboard",
            }
            : {
                html: `<p>Next, submit your licence and credentials so our team can review them.</p>
<p><strong>Your account has not been approved yet.</strong> Patients can book you only after your credentials are verified. We will email you as soon as a decision is made.</p>`,
                text: "Next, submit your licence and credentials so our team can review them. Your account has not been approved yet: patients can book you only after your credentials are verified.",
                label: "Submit your credentials",
            };

        await this.send(
            email,
            "Welcome to Rehab360: your application is not approved yet",
            `${hi}
<p>Thank you for applying to join Rehab360. Your email address is confirmed.</p>
${status.html}
${btn(url, status.label)}`,
            `Hi ${name},\n\nThank you for applying to join Rehab360. Your email address is confirmed.\n\n${status.text}\n\n${status.label}: ${url}`,
        );
    }

    /** Sent when a professional submits (or resubmits) their licence and credentials. */
    async sendApplicationReceived(email: string, name: string) {
        const url = `${this.appUrl}/pro`;
        await this.send(
            email,
            "We have received your Rehab360 application",
            `<p>Hi ${escapeHtml(name)},</p>
<p>Thank you. We have received your licence and credentials, and our team will now review them.</p>
<p><strong>This is not an approval.</strong> Your account is under review and patients cannot book you until it has been verified. We will email you as soon as a decision is made.</p>
<p><a href="${url}" style="display:inline-block;background:#0f6b4a;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">Go to your dashboard</a></p>`,
            `Hi ${name},\n\nWe have received your licence and credentials, and our team will now review them. This is not an approval: your account is under review and patients cannot book you until it has been verified. We will email you as soon as a decision is made.\n\n${url}`,
        );
    }
}

/** Where a professional's licence review stands, for the welcome email. */
export type PhysioLicenceStage = "NOT_SUBMITTED" | "UNDER_REVIEW" | "VERIFIED" | "REJECTED";

export function escapeHtml(s: string) {
    return s.replace(/[&<>"']/g, (c) =>
        ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
    );
}
