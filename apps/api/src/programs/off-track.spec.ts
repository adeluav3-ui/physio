import { findOffTrack, type PlanActivity } from "./off-track.js";

const NOW = new Date("2026-12-10T15:00:00Z");
const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const plan = (o: Partial<PlanActivity>): PlanActivity => ({
    patientId: "p1", patientName: "Ada", planStartedAt: day("2026-12-01"), lastCompletedOn: null, ...o,
});

describe("findOffTrack", () => {
    it("flags a patient whose last completed log is 3 or more days ago", () => {
        const r = findOffTrack([plan({ lastCompletedOn: day("2026-12-07") })], NOW);
        expect(r).toEqual([{ patientId: "p1", name: "Ada", lastLoggedOn: "2026-12-07", planStartedOn: "2026-12-01", daysSince: 3 }]);
    });

    it("does not flag a patient who logged 2 days ago", () => {
        expect(findOffTrack([plan({ lastCompletedOn: day("2026-12-08") })], NOW)).toEqual([]);
    });

    it("counts from the plan start when nothing has been logged yet", () => {
        expect(findOffTrack([plan({ planStartedAt: day("2026-12-09") })], NOW)).toEqual([]);
        const r = findOffTrack([plan({ planStartedAt: day("2026-12-05") })], NOW);
        expect(r[0]).toMatchObject({ lastLoggedOn: null, daysSince: 5 });
    });

    it("uses the most recent log across all of a patient's active plans", () => {
        const r = findOffTrack([
            plan({ lastCompletedOn: day("2026-11-20") }),               // old exercise programme
            plan({ lastCompletedOn: day("2026-12-09"), planStartedAt: day("2026-12-02") }), // recent goal-plan task
        ], NOW);
        expect(r).toEqual([]);
    });

    it("lists the most overdue patients first", () => {
        const r = findOffTrack([
            plan({ patientId: "a", patientName: "Bola", lastCompletedOn: day("2026-12-06") }),
            plan({ patientId: "b", patientName: "Chidi", lastCompletedOn: day("2026-12-01") }),
        ], NOW);
        expect(r.map(x => x.name)).toEqual(["Chidi", "Bola"]);
    });
});
