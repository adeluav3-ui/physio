import { BadRequestException, NotFoundException } from "@nestjs/common";
import { hasAnimation } from "@physio/shared";
import type { PrismaService } from "../prisma/prisma.service.js";

export const EXERCISE_NOT_LIVE = {
    code: "EXERCISE_NOT_LIVE",
    message: "This exercise has no animation yet, so it is not available. Please choose another exercise.",
} as const;

/**
 * Only exercises with an animation are live. Throws if any id is unknown (404)
 * or has no animation (400), so nothing without one reaches a plan, session or link.
 */
export async function assertLiveExercises(prisma: PrismaService, ids: string[]): Promise<void> {
    const unique = Array.from(new Set(ids));
    if (unique.length === 0) return;
    const found = await prisma.client.exercise.findMany({
        where: { id: { in: unique } },
        select: { id: true, poseKey: true, poseData: true },
    });
    if (found.length !== unique.length) {
        throw new NotFoundException({ code: "EXERCISE_NOT_FOUND", message: "One of the exercises is no longer in the library." });
    }
    if (found.some(e => !hasAnimation(e))) throw new BadRequestException(EXERCISE_NOT_LIVE);
}
