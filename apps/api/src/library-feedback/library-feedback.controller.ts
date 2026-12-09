import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import {
    exerciseFeedbackCreateSchema,
    exerciseFeedbackUpdateSchema,
    type ExerciseFeedbackCreateInput,
    type ExerciseFeedbackUpdateInput,
    type SessionUser,
} from "@physio/shared";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { Roles, RolesGuard } from "../auth/roles.guard.js";
import { CurrentUser } from "../common/current-user.decorator.js";
import { ZodBody } from "../common/zod-validation.pipe.js";
import { LibraryFeedbackService } from "./library-feedback.service.js";

@Controller("library-feedback")
@UseGuards(JwtAuthGuard, RolesGuard)
export class LibraryFeedbackController {
    constructor(private readonly feedback: LibraryFeedbackService) { }

    @Post()
    @Roles("PHYSIO")
    create(
        @CurrentUser() user: SessionUser,
        @Body(new ZodBody(exerciseFeedbackCreateSchema)) body: ExerciseFeedbackCreateInput,
    ) {
        return this.feedback.create(user, body);
    }

    @Get("mine")
    @Roles("PHYSIO")
    listMine(@CurrentUser() user: SessionUser) {
        return this.feedback.listMine(user);
    }

    @Get()
    @Roles("ADMIN")
    listAll(@Query("status") status?: string) {
        return this.feedback.listAll(status === "OPEN" || status === "RESOLVED" ? status : undefined);
    }

    @Patch(":id")
    @Roles("ADMIN")
    update(
        @CurrentUser() user: SessionUser,
        @Param("id") id: string,
        @Body(new ZodBody(exerciseFeedbackUpdateSchema)) body: ExerciseFeedbackUpdateInput,
    ) {
        return this.feedback.update(user, id, body);
    }
}
