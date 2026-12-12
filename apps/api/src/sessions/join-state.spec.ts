import { sessionJoinState } from "@physio/shared";

const NOW = new Date("2026-12-12T12:00:00Z");
const at = (mins: number) => new Date(NOW.getTime() + mins * 60_000).toISOString();

describe("sessionJoinState", () => {
    it("lets an express session (started a minute ago) be joined straight away", () => {
        const r = sessionJoinState({ status: "CONFIRMED", startsAt: at(-1), endsAt: at(29) }, NOW);
        expect(r).toEqual({ joinable: true, label: "Starting now", live: true });
    });

    it("opens 15 minutes before the start, not earlier", () => {
        expect(sessionJoinState({ status: "CONFIRMED", startsAt: at(15), endsAt: at(60) }, NOW).joinable).toBe(true);
        expect(sessionJoinState({ status: "CONFIRMED", startsAt: at(16), endsAt: at(60) }, NOW))
            .toEqual({ joinable: false, label: "Confirmed", live: true });
    });

    it("stays joinable until 5 minutes after the end", () => {
        expect(sessionJoinState({ status: "IN_PROGRESS", startsAt: at(-50), endsAt: at(-4) }, NOW).joinable).toBe(true);
        expect(sessionJoinState({ status: "IN_PROGRESS", startsAt: at(-50), endsAt: at(-6) }, NOW).live).toBe(false);
    });

    it("is never joinable while unpaid or cancelled", () => {
        expect(sessionJoinState({ status: "PENDING", startsAt: at(-1), endsAt: at(29) }, NOW).joinable).toBe(false);
        expect(sessionJoinState({ status: "CANCELLED", startsAt: at(-1), endsAt: at(29) }, NOW).joinable).toBe(false);
    });
});
