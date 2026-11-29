import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { CurrentUser } from "../common/current-user.decorator.js";
import type { SessionUser } from "@physio/shared";
import { MessagingService } from "./messaging.service.js";
import { z } from "zod";
import { idSchema } from "@physio/shared";

const getOrCreateThreadSchema = z.object({ recipientId: idSchema });
const attachmentSchema = z.object({
    url: z.string().url(),
    type: z.enum(["image", "video"]),
    name: z.string().max(255),
});
const sendMessageSchema = z.object({
    body: z.string().max(4000).default(""),
    attachments: z.array(attachmentSchema).max(4).optional(),
}).refine((d) => d.body.trim().length > 0 || (d.attachments && d.attachments.length > 0), {
    message: "Message must have text or at least one attachment",
});

@UseGuards(JwtAuthGuard)
@Controller("threads")
export class MessagingController {
    constructor(private readonly messaging: MessagingService) {}

    @Post()
    async getOrCreate(@CurrentUser() user: SessionUser, @Body() body: unknown) {
        const { recipientId } = getOrCreateThreadSchema.parse(body);
        return this.messaging.getOrCreateThread(user, recipientId);
    }

    @Get()
    async list(@CurrentUser() user: SessionUser) {
        return this.messaging.listThreads(user);
    }

    @Get(":id")
    async getThread(@CurrentUser() user: SessionUser, @Param("id") threadId: string) {
        return this.messaging.getThread(user, threadId);
    }

    @Get(":id/messages")
    async listMessages(@CurrentUser() user: SessionUser, @Param("id") threadId: string) {
        return this.messaging.listMessages(user, threadId);
    }

    @Post(":id/messages")
    async send(
        @CurrentUser() user: SessionUser,
        @Param("id") threadId: string,
        @Body() body: unknown,
    ) {
        const { body: text, attachments } = sendMessageSchema.parse(body);
        return this.messaging.sendMessage(user, threadId, text, attachments ?? []);
    }
}
