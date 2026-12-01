import { Body, Controller, Get, NotFoundException, Param, Post, Query, UseGuards } from "@nestjs/common";
import { z } from "zod";
import type { SessionUser } from "@physio/shared";
import { PACKAGES_ENABLED } from "@physio/shared";
import { PackagesService } from "./packages.service.js";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { Roles, RolesGuard } from "../auth/roles.guard.js";
import { CurrentUser } from "../common/current-user.decorator.js";
import { ZodBody } from "../common/zod-validation.pipe.js";

function requirePackages(): void {
    if (!PACKAGES_ENABLED) {
        throw new NotFoundException({ code: "FEATURE_DISABLED", message: "Packages are not available yet" });
    }
}

const purchaseSchema = z.object({
    physioId: z.string().uuid(),
    size: z.union([z.literal(3), z.literal(5), z.literal(10)]),
});

const redeemSchema = z.object({
    appointmentId: z.string().uuid(),
});

const bookFollowUpSchema = z.object({
    appointmentId: z.string().uuid(),
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime(),
    mode: z.enum(["CHAT", "AUDIO", "VIDEO"]),
});

@Controller("packages")
@UseGuards(JwtAuthGuard, RolesGuard)
export class PackagesController {
    constructor(private readonly packages: PackagesService) {}

    @Post()
    purchase(
        @CurrentUser() user: SessionUser,
        @Body(new ZodBody(purchaseSchema)) body: { physioId: string; size: 3 | 5 | 10 },
    ) {
        requirePackages();
        return this.packages.purchase(user, body.physioId, body.size);
    }

    @Get()
    listMine(@CurrentUser() user: SessionUser) {
        requirePackages();
        return this.packages.listMine(user);
    }

    @Get("active-for-appointment/:appointmentId")
    @Roles("PHYSIO")
    getActiveForAppointment(
        @CurrentUser() user: SessionUser,
        @Param("appointmentId") appointmentId: string,
    ) {
        requirePackages();
        return this.packages.getActiveForAppointment(user, appointmentId);
    }

    @Post("book-followup")
    @Roles("PHYSIO")
    bookFollowUp(
        @CurrentUser() user: SessionUser,
        @Body(new ZodBody(bookFollowUpSchema)) body: z.infer<typeof bookFollowUpSchema>,
    ) {
        requirePackages();
        return this.packages.bookFollowUp(
            user,
            body.appointmentId,
            new Date(body.startsAt),
            new Date(body.endsAt),
            body.mode,
        );
    }

    @Get(":id")
    getOne(@CurrentUser() user: SessionUser, @Param("id") id: string) {
        requirePackages();
        return this.packages.getOne(user, id);
    }

    @Post(":id/redeem")
    redeem(
        @CurrentUser() user: SessionUser,
        @Param("id") id: string,
        @Body(new ZodBody(redeemSchema)) body: { appointmentId: string },
    ) {
        requirePackages();
        return this.packages.redeem(user, id, body.appointmentId);
    }

    @Post("checkout")
    @Roles("PATIENT")
    checkout(
        @CurrentUser() user: SessionUser,
        @Body(new ZodBody(purchaseSchema)) body: { physioId: string; size: 3 | 5 | 10 },
    ) {
        requirePackages();
        return this.packages.checkout(user, body.physioId, body.size);
    }

    @Get(":id/confirm")
    confirmCheckout(
        @CurrentUser() user: SessionUser,
        @Param("id") id: string,
        @Query("ref") ref: string,
    ) {
        requirePackages();
        return this.packages.confirmCheckout(user, id, ref);
    }
}
