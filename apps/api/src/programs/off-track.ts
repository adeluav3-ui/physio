import { OFF_TRACK_DAYS } from "@physio/shared";

/** One active home plan (exercise programme or goal plan) and its latest completed log. */
export type PlanActivity = {
    patientId: string;
    patientName: string;
    planStartedAt: Date;
    lastCompletedOn: Date | null;
};

export type OffTrackPatient = {
    patientId: string;
    name: string;
    /** Latest day any exercise or task was logged as done, or null if never. */
    lastLoggedOn: string | null;
    /** When the earliest active plan started (used when nothing is logged yet). */
    planStartedOn: string;
    /** Whole days since the last log, or since the plan started if never logged. */
    daysSince: number;
};

const DAY_MS = 86_400_000;
const dayStart = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
const isoDay = (d: Date) => new Date(dayStart(d)).toISOString().slice(0, 10);

/**
 * Patients whose latest completed log, across all their active plans with this
 * professional, is OFF_TRACK_DAYS or more days ago. Most overdue first.
 */
export function findOffTrack(plans: PlanActivity[], now: Date, thresholdDays = OFF_TRACK_DAYS): OffTrackPatient[] {
    const byPatient = new Map<string, { name: string; start: Date; last: Date | null }>();
    for (const p of plans) {
        const cur = byPatient.get(p.patientId);
        if (!cur) {
            byPatient.set(p.patientId, { name: p.patientName, start: p.planStartedAt, last: p.lastCompletedOn });
            continue;
        }
        if (p.planStartedAt < cur.start) cur.start = p.planStartedAt;
        if (p.lastCompletedOn && (!cur.last || p.lastCompletedOn > cur.last)) cur.last = p.lastCompletedOn;
    }

    const today = dayStart(now);
    const out: OffTrackPatient[] = [];
    for (const [patientId, v] of byPatient) {
        const from = v.last ?? v.start;
        const daysSince = Math.floor((today - dayStart(from)) / DAY_MS);
        if (daysSince >= thresholdDays) {
            out.push({
                patientId,
                name: v.name,
                lastLoggedOn: v.last ? isoDay(v.last) : null,
                planStartedOn: isoDay(v.start),
                daysSince,
            });
        }
    }
    return out.sort((a, b) => b.daysSince - a.daysSince || a.name.localeCompare(b.name));
}
