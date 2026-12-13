import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, UseGuards } from "@nestjs/common";
import {
    exerciseLinkCreateSchema, exerciseLinkDoneSchema,
    type ExerciseLinkCreateInput, type ExerciseLinkDoneInput, type SessionUser,
} from "@physio/shared";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { Roles, RolesGuard } from "../auth/roles.guard.js";
import { CurrentUser } from "../common/current-user.decorator.js";
import { ZodBody } from "../common/zod-validation.pipe.js";
import { ExerciseLinksService } from "./exercise-links.service.js";

@Controller("exercise-links")
export class ExerciseLinksController {
    constructor(private readonly links: ExerciseLinksService) { }

    @UseGuards(JwtAuthGuard, RolesGuard)
    @Post()
    @Roles("PHYSIO")
    create(@CurrentUser() user: SessionUser, @Body(new ZodBody(exerciseLinkCreateSchema)) body: ExerciseLinkCreateInput) {
        return this.links.create(user, body);
    }

    @UseGuards(JwtAuthGuard, RolesGuard)
    @Get()
    @Roles("PHYSIO")
    list(@CurrentUser() user: SessionUser) {
        return this.links.list(user);
    }

    @UseGuards(JwtAuthGuard, RolesGuard)
    @Get(":id")
    @Roles("PHYSIO")
    detail(@CurrentUser() user: SessionUser, @Param("id", ParseUUIDPipe) id: string) {
        return this.links.detail(user, id);
    }

    /** Switch a link off: the page stops showing the exercises. */
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Post(":id/revoke")
    @Roles("PHYSIO")
    revoke(@CurrentUser() user: SessionUser, @Param("id", ParseUUIDPipe) id: string) {
        return this.links.revoke(user, id);
    }

    /** Public: the page behind the link (no account needed). */
    @Get("public/:token")
    publicView(@Param("token") token: string) {
        return this.links.publicView(token);
    }

    /** Public: mark one exercise done today. */
    @Post("public/:token/done")
    markDone(@Param("token") token: string, @Body(new ZodBody(exerciseLinkDoneSchema)) body: ExerciseLinkDoneInput) {
        return this.links.markDone(token, body);
    }

    /** Public: undo today's "done" for one exercise. */
    @Delete("public/:token/done/:itemId")
    undoDone(@Param("token") token: string, @Param("itemId", ParseUUIDPipe) itemId: string) {
        return this.links.undoDone(token, itemId);
    }
}
