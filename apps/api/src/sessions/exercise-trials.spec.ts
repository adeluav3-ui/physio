import { BadRequestException, ForbiddenException, NotFoundException } from "@nestjs/common";
import { exerciseTrialCreateSchema, exerciseTrialFeedbackSchema, type SessionUser } from "@physio/shared";
import { ExerciseTrialsService } from "./exercise-trials.service.js";

const physio = { id: "physio-1", role: "PHYSIO" } as SessionUser;
const patient = { id: "pat-1", role: "PATIENT" } as SessionUser;
const stranger = { id: "pat-9", role: "PATIENT" } as SessionUser;
const EX = "11111111-1111-4111-8111-111111111111";

function setup(over: { appt?: unknown; trial?: unknown; exercise?: unknown } = {}) {
    const client = {
        appointment: {
            findUnique: jest.fn().mockResolvedValue("appt" in over ? over.appt : { id: "appt-1", physioId: "physio-1", patientId: "pat-1", status: "IN_PROGRESS" }),
        },
        exercise: { findUnique: jest.fn().mockResolvedValue("exercise" in over ? over.exercise : { id: EX, poseKey: "HP-001", poseData: null }) },
        exerciseTrial: {
            create: jest.fn(async (a: { data: object }) => ({ id: "t-1", status: "SENT", ...a.data })),
            findUnique: jest.fn().mockResolvedValue("trial" in over ? over.trial : { id: "t-1", appointmentId: "appt-1", status: "SENT", openedAt: null }),
            findMany: jest.fn().mockResolvedValue([]),
            update: jest.fn(async (a: { data: object }) => ({ id: "t-1", ...a.data })),
        },
    };
    const audit = { record: jest.fn() };
    return { service: new ExerciseTrialsService({ client } as never, audit as never), client, audit };
}

describe("ExerciseTrialsService", () => {
    it("sends an exercise to try with the dose, without touching the plan", async () => {
        const { service, client } = setup();
        const t = await service.send(physio, "appt-1", { exerciseId: EX, sets: 3, reps: 10, holdSeconds: 5, note: "Stop if sharp" });
        expect(client.exerciseTrial.create).toHaveBeenCalledWith({
            data: { appointmentId: "appt-1", exerciseId: EX, sets: 3, reps: 10, holdSeconds: 5, note: "Stop if sharp" },
            include: { exercise: true },
        });
        expect(t.status).toBe("SENT");
        expect(client).not.toHaveProperty("programItem");
    });

    it("only lets the session's professional send, and only while the session is active", async () => {
        await expect(setup().service.send(patient, "appt-1", { exerciseId: EX })).rejects.toBeInstanceOf(ForbiddenException);
        await expect(setup({ appt: { id: "appt-1", physioId: "other", patientId: "pat-1", status: "IN_PROGRESS" } })
            .service.send(physio, "appt-1", { exerciseId: EX })).rejects.toBeInstanceOf(ForbiddenException);
        await expect(setup({ appt: { id: "appt-1", physioId: "physio-1", patientId: "pat-1", status: "COMPLETED" } })
            .service.send(physio, "appt-1", { exerciseId: EX })).rejects.toBeInstanceOf(BadRequestException);
        await expect(setup({ exercise: null }).service.send(physio, "appt-1", { exerciseId: EX })).rejects.toBeInstanceOf(NotFoundException);
        await expect(setup({ exercise: { id: EX, poseKey: null, poseData: null } }).service.send(physio, "appt-1", { exerciseId: EX }))
            .rejects.toMatchObject({ response: { code: "EXERCISE_NOT_LIVE" } });
    });

    it("marks a trial opened when the patient sees it, once", async () => {
        const { service, client } = setup();
        await service.open(patient, "appt-1", "t-1");
        expect(client.exerciseTrial.update).toHaveBeenCalledWith(expect.objectContaining({
            data: expect.objectContaining({ status: "OPENED" }),
        }));
        const again = setup({ trial: { id: "t-1", appointmentId: "appt-1", status: "OPENED" } });
        await again.service.open(patient, "appt-1", "t-1");
        expect(again.client.exerciseTrial.update).not.toHaveBeenCalled();
    });

    it("records the patient's rating, pain and comment and finishes the trial", async () => {
        const { service, client } = setup();
        await service.feedback(patient, "appt-1", "t-1", { rating: "okay", painScore: 4, comment: "A pull at the top" });
        const data = client.exerciseTrial.update.mock.calls[0]![0].data as Record<string, unknown>;
        expect(data).toMatchObject({ status: "DONE", feel: "okay", painScore: 4, feedbackNote: "A pull at the top" });
        expect(data.feedbackAt).toBeInstanceOf(Date);
    });

    it("refuses feedback on a cancelled trial and from anyone but the session's patient", async () => {
        await expect(setup({ trial: { id: "t-1", appointmentId: "appt-1", status: "CANCELLED" } })
            .service.feedback(patient, "appt-1", "t-1", { rating: "easy" })).rejects.toBeInstanceOf(BadRequestException);
        await expect(setup().service.feedback(stranger, "appt-1", "t-1", { rating: "easy" })).rejects.toBeInstanceOf(ForbiddenException);
        await expect(setup().service.feedback(physio, "appt-1", "t-1", { rating: "easy" })).rejects.toBeInstanceOf(ForbiddenException);
    });

    it("rejects a trial id from another session", async () => {
        await expect(setup({ trial: { id: "t-1", appointmentId: "appt-2", status: "SENT" } })
            .service.open(patient, "appt-1", "t-1")).rejects.toBeInstanceOf(NotFoundException);
    });

    it("lets the professional cancel a waiting trial, but leaves a finished one alone", async () => {
        const { service, client } = setup();
        await service.cancel(physio, "appt-1", "t-1");
        expect(client.exerciseTrial.update.mock.calls[0]![0].data).toMatchObject({ status: "CANCELLED" });
        const done = setup({ trial: { id: "t-1", appointmentId: "appt-1", status: "DONE" } });
        await done.service.cancel(physio, "appt-1", "t-1");
        expect(done.client.exerciseTrial.update).not.toHaveBeenCalled();
        await expect(setup().service.cancel(patient, "appt-1", "t-1")).rejects.toBeInstanceOf(ForbiddenException);
    });
});

describe("trial schemas", () => {
    it("accepts the three ratings and an optional 0-10 pain score", () => {
        expect(exerciseTrialFeedbackSchema.parse({ rating: "painful", painScore: 0 })).toEqual({ rating: "painful", painScore: 0 });
        expect(() => exerciseTrialFeedbackSchema.parse({ rating: "great" })).toThrow();
        expect(() => exerciseTrialFeedbackSchema.parse({ rating: "easy", painScore: 11 })).toThrow();
    });

    it("bounds the dose", () => {
        expect(() => exerciseTrialCreateSchema.parse({ exerciseId: EX, sets: 0 })).toThrow();
        expect(exerciseTrialCreateSchema.parse({ exerciseId: EX, sets: 3, reps: 10, holdSeconds: 0 }).holdSeconds).toBe(0);
    });
});
