import { Body, Controller, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { flyerRequestSchema, type FlyerRequest, type SessionUser } from "@physio/shared";
import { z } from "zod";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { Roles, RolesGuard } from "../auth/roles.guard.js";
import { CurrentUser } from "../common/current-user.decorator.js";
import { ZodBody } from "../common/zod-validation.pipe.js";
import { MarketingService } from "./marketing.service.js";

const recordFlyerSchema = flyerRequestSchema.extend({
    profileHash: z.string().min(8).max(64),
    pngUrl: z.string().url().nullable().optional(),
    pdfUrl: z.string().url().nullable().optional(),
});

@Controller("marketing")
export class MarketingController {
    constructor(private readonly marketing: MarketingService) { }

    @UseGuards(JwtAuthGuard, RolesGuard)
    @Get("me")
    @Roles("PHYSIO")
    getMine(@CurrentUser() user: SessionUser) {
        return this.marketing.getMine(user);
    }

    @UseGuards(JwtAuthGuard, RolesGuard)
    @Get("me/flyer-data")
    @Roles("PHYSIO")
    flyerData(@CurrentUser() user: SessionUser) {
        return this.marketing.flyerData(user);
    }

    @UseGuards(JwtAuthGuard, RolesGuard)
    @Patch("me/slug")
    @Roles("PHYSIO")
    updateSlug(@CurrentUser() user: SessionUser, @Body() body: { slug?: unknown }) {
        return this.marketing.updateSlug(user, body?.slug);
    }

    @UseGuards(JwtAuthGuard, RolesGuard)
    @Post("me/photo")
    @Roles("PHYSIO")
    setPhoto(@CurrentUser() user: SessionUser, @Body() body: { photoUrl?: unknown; consent?: unknown }) {
        return this.marketing.setPhoto(user, body ?? {});
    }

    @UseGuards(JwtAuthGuard, RolesGuard)
    @Post("me/flyers")
    @Roles("PHYSIO")
    recordFlyer(@CurrentUser() user: SessionUser, @Body(new ZodBody(recordFlyerSchema)) body: FlyerRequest & { profileHash: string; pngUrl?: string | null; pdfUrl?: string | null }) {
        return this.marketing.recordFlyer(user, body);
    }

    /** Public: a specialist's page by their link. */
    @Get("slug/:slug")
    bySlug(@Param("slug") slug: string) {
        return this.marketing.bySlug(slug);
    }

    /** Public: count a visit to a link (the web app sends at most one per visitor per 30 days). */
    @Post("visit")
    visit(@Body() body: { slug?: unknown }) {
        return this.marketing.recordVisit(body?.slug);
    }
}
