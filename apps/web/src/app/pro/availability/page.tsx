"use client";

import { useEffect, useId, useState } from "react";
import { Pill, PillGroup, PillRow, Select, StickyActionBar, Toggle } from "@physio/ui";
import { MAX_SESSION_MIN } from "@physio/shared";

/** What the API stores: one block per mode (ANY = every mode). */
type AvailBlock = { weekday: number; startMinute: number; endMinute: number; mode: "VIDEO" | "AUDIO" | "CHAT" | "HOME" | "ANY" };
type Mode = "VIDEO" | "AUDIO" | "CHAT";
/** What the page edits: a time range with the modes offered in it. */
type Range = { key: number; weekday: number; startMinute: number; endMinute: number; modes: Mode[] };
type DayOff = { id: string; date: string; reason: string | null };

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** Monday first, as the week is shown to physios. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const MODES: Mode[] = ["VIDEO", "AUDIO", "CHAT"];
const MODE_OPTIONS = [
    { value: "VIDEO" as const, label: "Video" },
    { value: "AUDIO" as const, label: "Audio" },
    { value: "CHAT" as const, label: "Chat" },
];
const LENGTHS = [30, 45, 60];
const BREAKS = [{ v: 0, label: "None" }, { v: 10, label: "10 min" }, { v: 15, label: "15 min" }];

function minutesToTime(m: number) {
    return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}
function timeToMinutes(t: string): number {
    const [h, m] = t.split(":");
    return parseInt(h ?? "0", 10) * 60 + parseInt(m ?? "0", 10);
}

const TIME_OPTIONS: string[] = [];
for (let h = 6; h <= 22; h++) {
    for (const min of [0, 30]) {
        if (h === 22 && min === 30) continue;
        TIME_OPTIONS.push(minutesToTime(h * 60 + min));
    }
}

let nextKey = 1;

/** Group stored blocks into time ranges with their modes. HOME blocks have no editor here and are kept as they are. */
function toRanges(blocks: AvailBlock[]): Range[] {
    const map = new Map<string, Range>();
    for (const b of blocks) {
        if (b.mode === "HOME") continue;
        const id = `${b.weekday}-${b.startMinute}-${b.endMinute}`;
        const r = map.get(id) ?? { key: nextKey++, weekday: b.weekday, startMinute: b.startMinute, endMinute: b.endMinute, modes: [] };
        const add: Mode[] = b.mode === "ANY" ? MODES : [b.mode];
        for (const m of add) if (!r.modes.includes(m)) r.modes.push(m);
        map.set(id, r);
    }
    return [...map.values()].sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute);
}

/** Expand ranges back into blocks: all three modes become one ANY block. */
function toBlocks(ranges: Range[], kept: AvailBlock[]): AvailBlock[] {
    const out: AvailBlock[] = [...kept];
    for (const r of ranges) {
        const base = { weekday: r.weekday, startMinute: r.startMinute, endMinute: r.endMinute };
        if (MODES.every(m => r.modes.includes(m))) out.push({ ...base, mode: "ANY" });
        else for (const m of r.modes) out.push({ ...base, mode: m });
    }
    return out;
}

export default function ProAvailabilityPage() {
    const [ranges, setRanges] = useState<Range[]>([]);
    const [homeBlocks, setHomeBlocks] = useState<AvailBlock[]>([]);
    const [daysOff, setDaysOff] = useState<DayOff[]>([]);
    const [acceptingPatients, setAcceptingPatients] = useState(true);
    const [sessionMinutes, setSessionMinutes] = useState(30);
    const [bufferMinutes, setBufferMinutes] = useState(15);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [addDayOffDate, setAddDayOffDate] = useState("");
    const dayOffId = useId();

    useEffect(() => {
        Promise.all([
            fetch("/api/proxy/physios/me").then(r => r.ok ? r.json() : null),
            fetch("/api/proxy/booking/days-off").then(r => r.ok ? r.json() : []),
        ]).then(([profile, dOff]) => {
            if (profile) {
                fetch(`/api/proxy/booking/availability/${profile.userId}`)
                    .then(r => r.ok ? r.json() : [])
                    .then((av: AvailBlock[]) => {
                        setRanges(toRanges(av));
                        setHomeBlocks(av.filter(b => b.mode === "HOME"));
                    });
                setAcceptingPatients(profile.acceptingPatients ?? true);
                // Pilot sessions are capped (MAX_SESSION_MIN); show what booking actually uses.
                setSessionMinutes(Math.min(profile.sessionMinutes ?? 30, MAX_SESSION_MIN));
                setBufferMinutes(profile.bufferMinutes ?? 15);
            }
            setDaysOff(dOff);
        }).catch(() => {});
    }, []);

    const dayRanges = (weekday: number) => ranges.filter(r => r.weekday === weekday);

    function toggleDay(weekday: number, on: boolean) {
        setRanges(prev => on
            ? [...prev, { key: nextKey++, weekday, startMinute: 9 * 60, endMinute: 17 * 60, modes: ["VIDEO"] }]
            : prev.filter(r => r.weekday !== weekday));
    }
    function updateRange(key: number, patch: Partial<Range>) {
        setRanges(prev => prev.map(r => r.key === key ? { ...r, ...patch } : r));
    }
    function addRange(weekday: number) {
        setRanges(prev => [...prev, { key: nextKey++, weekday, startMinute: 18 * 60, endMinute: 21 * 60, modes: ["VIDEO"] }]);
    }
    function removeRange(key: number) {
        setRanges(prev => prev.filter(r => r.key !== key));
    }

    async function handleAddDayOff() {
        if (!addDayOffDate) return;
        const res = await fetch("/api/proxy/booking/days-off", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ date: addDayOffDate }),
        });
        if (res.ok) {
            const d: DayOff = await res.json();
            setDaysOff(prev => [...prev, d]);
            setAddDayOffDate("");
        }
    }

    async function handleRemoveDayOff(id: string) {
        await fetch(`/api/proxy/booking/days-off/${id}`, { method: "DELETE" });
        setDaysOff(prev => prev.filter(d => d.id !== id));
    }

    async function handleSave() {
        setError(null);
        const bad = ranges.find(r => r.endMinute <= r.startMinute);
        if (bad) { setError(`${DAYS[bad.weekday]}: the end time must be after the start time.`); return; }
        const noMode = ranges.find(r => r.modes.length === 0);
        if (noMode) { setError(`${DAYS[noMode.weekday]}: pick at least one of Video, Audio or Chat.`); return; }
        setSaving(true);
        try {
            const [r1, r2] = await Promise.all([
                fetch("/api/proxy/booking/availability", {
                    method: "POST", headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ slots: toBlocks(ranges, homeBlocks) }),
                }),
                fetch("/api/proxy/physios/me/settings", {
                    method: "PATCH", headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ acceptingPatients, sessionMinutes, bufferMinutes }),
                }),
            ]);
            if (!r1.ok || !r2.ok) {
                const b = await (r1.ok ? r2 : r1).json().catch(() => ({}));
                throw new Error((b as { message?: string }).message ?? "Save failed");
            }
            setSaved(true); setTimeout(() => setSaved(false), 2500);
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setSaving(false);
        }
    }

    const saveLabel = saving ? "Saving…" : saved ? "Saved" : "Save availability";

    // ── Settings: session length, break, accepting patients ──────────────────
    const settingsCard = (
        <div className="card av-card">
            <div className="av-h">Session length</div>
            <PillRow label="Session length">
                {LENGTHS.map(n => (
                    <Pill key={n} pressed={sessionMinutes === n} disabled={n > MAX_SESSION_MIN} onClick={() => setSessionMinutes(n)}>
                        {n} min
                    </Pill>
                ))}
            </PillRow>
            {LENGTHS.some(n => n > MAX_SESSION_MIN) && (
                <p className="av-note">Sessions are {MAX_SESSION_MIN} minutes during the pilot.</p>
            )}
            <div className="av-h" style={{ marginTop: 14 }}>Break between sessions</div>
            <PillRow label="Break between sessions">
                {BREAKS.map(b => (
                    <Pill key={b.v} pressed={bufferMinutes === b.v} onClick={() => setBufferMinutes(b.v)}>{b.label}</Pill>
                ))}
            </PillRow>
            <div className="av-accepting">
                <div style={{ minWidth: 0 }}>
                    <div className="av-h" style={{ margin: 0 }}>Accepting new patients</div>
                    <div className="av-note" style={{ margin: 0 }}>Turn off to pause new bookings</div>
                </div>
                <Toggle checked={acceptingPatients} onChange={setAcceptingPatients} label="Accepting new patients" />
            </div>
        </div>
    );

    // ── Days off ──────────────────────────────────────────────────────────────
    const daysOffCard = (
        <div className="card av-card">
            <div className="av-h">Days off</div>
            {daysOff.length === 0 && <p className="av-note">No days off added.</p>}
            {daysOff.map(d => (
                <div key={d.id} className="av-dayoff">
                    <span>{new Date(d.date).toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short" })}</span>
                    <button type="button" onClick={() => handleRemoveDayOff(d.id)} className="btn2" style={{ minHeight: 44, minWidth: 80, fontSize: 15, padding: "0 14px" }}>
                        Remove
                    </button>
                </div>
            ))}
            <div className="av-add-dayoff">
                <div style={{ flex: "1 1 160px", minWidth: 0 }}>
                    <label htmlFor={dayOffId} className="r-label">Date</label>
                    <input id={dayOffId} type="date" className="r-input" value={addDayOffDate} min={new Date().toISOString().slice(0, 10)}
                        onChange={e => setAddDayOffDate(e.target.value)} />
                </div>
                <button type="button" onClick={handleAddDayOff} disabled={!addDayOffDate} className="btn2"
                    style={{ minHeight: 48, padding: "0 16px", opacity: addDayOffDate ? 1 : 0.5, flex: "1 1 160px" }}>
                    + Add a day off
                </button>
            </div>
        </div>
    );

    // ── One block per day (card on phones, row on desktop) ───────────────────
    const days = WEEK.map(weekday => {
        const name = DAYS[weekday]!;
        const rs = dayRanges(weekday);
        const on = rs.length > 0;
        return (
            <div key={weekday} className={on ? "av-day" : "av-day av-day-off"}>
                <div className="av-day-head">
                    <h2 className="av-day-name">{name}</h2>
                    <Toggle checked={on} onChange={v => toggleDay(weekday, v)} label={`${name} working`} onText="Working" offText="Day off" />
                </div>
                {on && (
                    <div className="av-ranges">
                        {rs.map((r, i) => (
                            <div key={r.key} className="av-range">
                                <div className="av-times">
                                    <Select label="Start" value={minutesToTime(r.startMinute)} aria-label={`${name} start time${rs.length > 1 ? ` ${i + 1}` : ""}`}
                                        onChange={e => updateRange(r.key, { startMinute: timeToMinutes(e.target.value) })}>
                                        {TIME_OPTIONS.map(t => <option key={t}>{t}</option>)}
                                    </Select>
                                    <Select label="End" value={minutesToTime(r.endMinute)} aria-label={`${name} end time${rs.length > 1 ? ` ${i + 1}` : ""}`}
                                        onChange={e => updateRange(r.key, { endMinute: timeToMinutes(e.target.value) })}>
                                        {TIME_OPTIONS.map(t => <option key={t}>{t}</option>)}
                                    </Select>
                                </div>
                                <div className="av-modes">
                                    <PillGroup label={`${name} session modes`} options={MODE_OPTIONS} value={r.modes} multiple
                                        onChange={v => updateRange(r.key, { modes: v as Mode[] })} />
                                    {rs.length > 1 && (
                                        <button type="button" onClick={() => removeRange(r.key)} className="av-remove" aria-label={`Remove ${name} time ${i + 1}`}>
                                            Remove
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                        <button type="button" onClick={() => addRange(weekday)} className="btn2 av-add-time">+ Add time</button>
                    </div>
                )}
            </div>
        );
    });

    return (
        <div className="av-page">
            <div className="r-page-header" style={{ marginBottom: 0 }}>
                <div>
                    <h1>Availability</h1>
                    <p>Patients can only book inside these hours</p>
                </div>
            </div>

            {error && <div role="alert" className="av-error">{error}</div>}

            <div className="av-layout">
                <div className="av-main">
                    <div className="only-phone">{settingsCard}</div>
                    <div className="av-days">{days}</div>
                    <div className="only-phone">{daysOffCard}</div>
                </div>
                <div className="av-side only-desktop">
                    {settingsCard}
                    {daysOffCard}
                    <button type="button" className="btn" onClick={handleSave} disabled={saving} style={{ width: "100%", minHeight: 48 }}>
                        {saveLabel}
                    </button>
                </div>
            </div>

            <StickyActionBar className="only-phone-flex av-sticky">
                <button type="button" className="btn" onClick={handleSave} disabled={saving} style={{ minHeight: 48 }}>
                    {saveLabel}
                </button>
            </StickyActionBar>
        </div>
    );
}
