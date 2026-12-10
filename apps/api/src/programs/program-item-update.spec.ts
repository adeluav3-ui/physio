import { BadRequestException, ForbiddenException, NotFoundException } from "@nestjs/common";
import { frequencyLabel, programItemUpdateSchema, type SessionUser } from "@physio/shared";
import { ProgramsService } from "./programs.service.js";

const physio = { id: "physio-1", role: "PHYSIO" } as SessionUser;

function setup(over: { program?: unknown; appt?: unknown; item?: unknown } = {}) {
    const updated = { id: "item-1", sets: 4, reps: 12, exercise: { id: "ex-1" } };
    const client = {
        program: {
            findUnique: jest.fn().mockResolvedValue("program" in over ? over.program : { id: "prog-1", patientId: "pat-1", status: "ACTIVE" }),
            update: jest.fn().mockReturnValue("program-update"),
        },
        appointment: { findFirst: jest.fn().mockResolvedValue("appt" in over ? over.appt : { id: "appt-1" }) },
        programItem: {
            findUnique: jest.fn().mockResolvedValue("item" in over ? over.item : { id: "item-1", programId: "prog-1" }),
            update: jest.fn().mockReturnValue("item-update"),
        },
        $transaction: jest.fn().mockResolvedValue([updated, {}]),
    };
    const audit = { record: jest.fn() };
    const service = new ProgramsService({ client } as never, audit as never, {} as never);
    return { service, client, audit, updated };
}

describe("ProgramsService.updateItem", () => {
    it("updates only the fields sent and bumps the programme version", async () => {
        const { service, client, audit, updated } = setup();
        const r = await service.updateItem(physio, "prog-1", "item-1", { sets: 4, reps: 12, frequency: "Twice daily" });
        expect(r).toBe(updated);
        expect(client.programItem.update).toHaveBeenCalledWith({
            where: { id: "item-1" },
            data: { sets: 4, reps: 12, frequency: "Twice daily" },
            include: { exercise: true },
        });
        expect(client.program.update).toHaveBeenCalledWith({ where: { id: "prog-1" }, data: { version: { increment: 1 } } });
        expect(audit.record).toHaveBeenCalled();
    });

    it("clears the note when an empty note is sent", async () => {
        const { service, client } = setup();
        await service.updateItem(physio, "prog-1", "item-1", { notes: "" });
        expect(client.programItem.update.mock.calls[0][0].data).toEqual({ notes: null });
    });

    it("refuses an item from another programme", async () => {
        const { service } = setup({ item: { id: "item-1", programId: "other" } });
        await expect(service.updateItem(physio, "prog-1", "item-1", { sets: 2 })).rejects.toBeInstanceOf(NotFoundException);
    });

    it("refuses a physio with no appointment with the patient", async () => {
        const { service } = setup({ appt: null });
        await expect(service.updateItem(physio, "prog-1", "item-1", { sets: 2 })).rejects.toBeInstanceOf(ForbiddenException);
    });

    it("refuses a discharged programme", async () => {
        const { service } = setup({ program: { id: "prog-1", patientId: "pat-1", status: "DISCHARGED" } });
        await expect(service.updateItem(physio, "prog-1", "item-1", { sets: 2 })).rejects.toBeInstanceOf(BadRequestException);
    });

    it("refuses anyone but a physio", async () => {
        const { service } = setup();
        await expect(service.updateItem({ id: "p", role: "PATIENT" } as SessionUser, "prog-1", "item-1", { sets: 2 }))
            .rejects.toBeInstanceOf(ForbiddenException);
    });
});

describe("programItemUpdateSchema", () => {
    it("accepts a partial change", () => {
        expect(programItemUpdateSchema.parse({ reps: 15 })).toEqual({ reps: 15 });
    });
    it("rejects an empty change and out-of-range values", () => {
        expect(programItemUpdateSchema.safeParse({}).success).toBe(false);
        expect(programItemUpdateSchema.safeParse({ sets: 0 }).success).toBe(false);
        expect(programItemUpdateSchema.safeParse({ reps: 101 }).success).toBe(false);
    });
});

describe("frequencyLabel", () => {
    it("turns older codes into readable labels and keeps labels as they are", () => {
        expect(frequencyLabel("TWICE_DAILY")).toBe("Twice daily");
        expect(frequencyLabel("Daily")).toBe("Daily");
        expect(frequencyLabel("daily")).toBe("Daily");
        expect(frequencyLabel("twice daily")).toBe("Twice daily");
        expect(frequencyLabel(null)).toBe("");
    });
});
