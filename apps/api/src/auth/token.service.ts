import { BadRequestException, Injectable } from "@nestjs/common";
import crypto from "node:crypto";
import { PrismaService } from "../prisma/prisma.service.js";

type Purpose = "verify_email" | "reset_password";

@Injectable()
export class TokenService {
    constructor(private readonly prisma: PrismaService) { }

    async create(userId: string, purpose: Purpose, ttlHours: number) {
        const token = crypto.randomBytes(32).toString("base64url");
        const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);

        await this.prisma.client.emailToken.create({
            data: { userId, token, purpose, expiresAt },
        });

        return token;
    }

    async consume(token: string, purpose: Purpose) {
        const record = await this.prisma.client.emailToken.findUnique({ where: { token } });
        if (!record || record.purpose !== purpose) {
            throw new BadRequestException({ code: "INVALID_TOKEN", message: "Invalid or expired link" });
        }
        if (record.usedAt) {
            throw new BadRequestException({ code: "TOKEN_USED", message: "This link has already been used" });
        }
        if (record.expiresAt < new Date()) {
            throw new BadRequestException({ code: "TOKEN_EXPIRED", message: "This link has expired" });
        }

        await this.prisma.client.emailToken.update({
            where: { id: record.id },
            data: { usedAt: new Date() },
        });

        return record;
    }

    async createOtp(userId: string, purpose: Purpose, ttlMinutes: number): Promise<string> {
        // Remove any pending OTPs for this user+purpose to avoid stale codes
        await this.prisma.client.emailToken.deleteMany({
            where: { userId, purpose, usedAt: null },
        });

        const otp = String(Math.floor(100_000 + Math.random() * 900_000));
        const expiresAt = new Date(Date.now() + ttlMinutes * 60_000);

        await this.prisma.client.emailToken.create({
            data: { userId, token: otp, purpose, expiresAt },
        });

        return otp;
    }

    async consumeOtp(email: string, otp: string, purpose: Purpose) {
        const user = await this.prisma.client.user.findUnique({ where: { email } });
        if (!user) {
            throw new BadRequestException({ code: "INVALID_OTP", message: "Invalid code" });
        }

        const record = await this.prisma.client.emailToken.findFirst({
            where: { userId: user.id, token: otp, purpose },
        });
        if (!record) {
            throw new BadRequestException({ code: "INVALID_OTP", message: "Invalid or expired code" });
        }
        if (record.usedAt) {
            throw new BadRequestException({ code: "OTP_USED", message: "This code has already been used" });
        }
        if (record.expiresAt < new Date()) {
            throw new BadRequestException({ code: "OTP_EXPIRED", message: "This code has expired" });
        }

        await this.prisma.client.emailToken.update({
            where: { id: record.id },
            data: { usedAt: new Date() },
        });

        return record;
    }
}
