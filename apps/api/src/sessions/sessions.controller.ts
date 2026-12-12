import { Body, Controller, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import {
    exerciseTrialCreateSchema,
    exerciseTrialFeedbackSchema,
    sessionNoteSchema,
    type ExerciseTrialCreateInput,
    type ExerciseTrialFeedbackInput,
    type SessionNoteInput,
    type SessionUser,
} from "@physio/shared";
import { SessionsService } from "./sessions.service.js";
import { SessionNotesService } from "./session-notes.service.js";
import { ExerciseTrialsService } from "./exercise-trials.service.js";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { Roles, RolesGuard } from "../auth/roles.guard.js";
import { CurrentUser } from "../common/current-user.decorator.js";
import { ZodBody } from "../common/zod-validation.pipe.js";

@Controller("sessions")
@UseGuards(JwtAuthGuard, RolesGuard)
export class SessionsController {
    constructor(
        private readonly sessions: SessionsService,
        private readonly notes: SessionNotesService,
        private readonly trials: ExerciseTrialsService,
    ) { }

    @Post(":appointmentId/join")
    join(@CurrentUser() user: SessionUser, @Param("appointmentId") appointmentId: string) {
        return this.sessions.join(user, appointmentId);
    }

    @Post(":appointmentId/end")
    end(
        @CurrentUser() user: SessionUser,
        @Param("appointmentId") appointmentId: string,
        @Body() body: { quality?: Record<string, unknown> },
    ) {
        return this.sessions.end(user, appointmentId, body.quality);
    }

    @Get(":appointmentId")
    getForCaller(@CurrentUser() user: SessionUser, @Param("appointmentId") appointmentId: string) {
        return this.sessions.getForCaller(user, appointmentId);
    }

    @Post("notes")
    @Roles("PHYSIO", "ADMIN")
    upsertNote(@CurrentUser() user: SessionUser, @Body(new ZodBody(sessionNoteSchema)) body: SessionNoteInput) {
        return this.notes.upsert(user, body);
    }

    @Get(":appointmentId/notes")
    getNote(@CurrentUser() user: SessionUser, @Param("appointmentId") appointmentId: string) {
        return this.notes.get(user, appointmentId);
    }

    @Post(":appointmentId/notes/sign")
    @Roles("PHYSIO", "ADMIN")
    signNote(@CurrentUser() user: SessionUser, @Param("appointmentId") appointmentId: string) {
        return this.notes.sign(user, appointmentId);
    }

    @Post(":appointmentId/notes/addendum")
    @Roles("PHYSIO", "ADMIN")
    addAddendum(
        @CurrentUser() user: SessionUser,
        @Param("appointmentId") appointmentId: string,
        @Body() body: { body: string },
    ) {
        return this.notes.addAddendum(user, appointmentId, body.body);
    }

    @Post(":appointmentId/patient-summary")
    @Roles("PHYSIO", "ADMIN")
    upsertSummary(
        @CurrentUser() user: SessionUser,
        @Param("appointmentId") appointmentId: string,
        @Body() body: { body: string },
    ) {
        return this.notes.upsertSummary(user, appointmentId, body.body);
    }

    @Post(":appointmentId/patient-summary/approve")
    @Roles("PHYSIO", "ADMIN")
    approveSummary(@CurrentUser() user: SessionUser, @Param("appointmentId") appointmentId: string) {
        return this.notes.approveSummary(user, appointmentId);
    }

    @Get(":appointmentId/patient-summary")
    getSummary(@CurrentUser() user: SessionUser, @Param("appointmentId") appointmentId: string) {
        return this.notes.getSummary(user, appointmentId);
    }

    // ── Diagnostic exercises ──────────────────────────────────────────────────

    @Post(":appointmentId/diagnostic")
    @Roles("PHYSIO")
    sendDiagnosticExercise(
        @CurrentUser() user: SessionUser,
        @Param("appointmentId") appointmentId: string,
        @Body() body: { exerciseId: string },
    ) {
        return this.sessions.sendDiagnosticExercise(user, appointmentId, body.exerciseId);
    }

    @Get(":appointmentId/diagnostic")
    listDiagnosticExercises(
        @CurrentUser() user: SessionUser,
        @Param("appointmentId") appointmentId: string,
    ) {
        return this.sessions.listDiagnosticExercises(user, appointmentId);
    }

    @Patch(":appointmentId/diagnostic/:seId")
    @Roles("PATIENT")
    submitDiagnosticFeedback(
        @CurrentUser() user: SessionUser,
        @Param("appointmentId") appointmentId: string,
        @Param("seId") seId: string,
        @Body() body: { feel?: "easy" | "okay" | "painful"; painScore?: number; feedbackNote?: string },
    ) {
        return this.sessions.submitDiagnosticFeedback(user, appointmentId, seId, body);
    }

    // ── Try first: exercise trials ────────────────────────────────────────────

    @Post(":appointmentId/trials")
    @Roles("PHYSIO")
    sendTrial(
        @CurrentUser() user: SessionUser,
        @Param("appointmentId") appointmentId: string,
        @Body(new ZodBody(exerciseTrialCreateSchema)) body: ExerciseTrialCreateInput,
    ) {
        return this.trials.send(user, appointmentId, body);
    }

    @Get(":appointmentId/trials")
    listTrials(@CurrentUser() user: SessionUser, @Param("appointmentId") appointmentId: string) {
        return this.trials.list(user, appointmentId);
    }

    @Post(":appointmentId/trials/:trialId/open")
    @Roles("PATIENT")
    openTrial(
        @CurrentUser() user: SessionUser,
        @Param("appointmentId") appointmentId: string,
        @Param("trialId") trialId: string,
    ) {
        return this.trials.open(user, appointmentId, trialId);
    }

    @Post(":appointmentId/trials/:trialId/feedback")
    @Roles("PATIENT")
    trialFeedback(
        @CurrentUser() user: SessionUser,
        @Param("appointmentId") appointmentId: string,
        @Param("trialId") trialId: string,
        @Body(new ZodBody(exerciseTrialFeedbackSchema)) body: ExerciseTrialFeedbackInput,
    ) {
        return this.trials.feedback(user, appointmentId, trialId, body);
    }

    @Post(":appointmentId/trials/:trialId/cancel")
    @Roles("PHYSIO")
    cancelTrial(
        @CurrentUser() user: SessionUser,
        @Param("appointmentId") appointmentId: string,
        @Param("trialId") trialId: string,
    ) {
        return this.trials.cancel(user, appointmentId, trialId);
    }
}
