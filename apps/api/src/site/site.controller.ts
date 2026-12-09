import { Controller, Get } from "@nestjs/common";
import { DEFAULT_LANDING_FOCUS, isLandingFocus, type LandingFocus } from "@physio/shared";
import { PrismaService } from "../prisma/prisma.service.js";

/**
 * Public, read-only site settings for the marketing pages. No login needed:
 * it exposes only which audience the landing page leads with.
 */
@Controller("site")
export class SiteController {
    constructor(private readonly prisma: PrismaService) { }

    @Get("landing")
    async landing(): Promise<{ focus: LandingFocus }> {
        const row = await this.prisma.client.pilotSettings.findUnique({
            where: { id: 1 },
            select: { landingFocus: true },
        });
        return { focus: isLandingFocus(row?.landingFocus) ? row.landingFocus : DEFAULT_LANDING_FOCUS };
    }
}
