"use client";

import { useEffect, useState } from "react";

type AvailBlock = { weekday: number; startMinute: number; endMinute: number; mode: Mode };
type Mode = "VIDEO" | "AUDIO" | "CHAT" | "ANY";
type DayOff = { id: string; date: string; reason: string | null };
type Settings = {
    sessionMinutes: number;
    bufferMinutes: number;
    acceptingPatients: boolean;
    sessionTypes: string[];
};

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const SESSION_OPTS = [30, 45, 60];
const BUFFER_OPTS = [0, 10, 15];
const MODES: Mode[] = ["VIDEO", "AUDIO", "CHAT"];
const MODE_LABELS: Record<Mode, string> = { VIDEO: "Video", AUDIO: "Audio", CHAT: "Chat", ANY: "Any" };

function minutesToTime(m: number) {
    const h = Math.floor(m / 60);
    const min = m % 60;
    return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

function timeToMinutes(t: string): number {
    const [hStr, mStr] = t.split(":");
    return parseInt(hStr ?? "0", 10) * 60 + parseInt(mStr ?? "0", 10);
}

const TIME_OPTIONS: string[] = [];
for (let h = 6; h <= 22; h++) {
    for (const min of [0, 30]) {
        if (h === 22 && min === 30) continue;
        TIME_OPTIONS.push(minutesToTime(h * 60 + min));
    }
}

// ── Toggle button ─────────────────────────────────────────────────────────────
function Toggle({ on, onToggle, label }: { on: boolean; onToggle: () => void; label: string }) {
    return (
        <button
            onClick={onToggle}
            aria-label={label}
            style={{
                width: 48, height: 28, borderRadius: 99, flexShrink: 0,
                background: on ? "#1b7d0e" : "#c3d1de",
                position: "relative", cursor: "pointer", border: 0,
                transition: "background .15s",
            }}
        >
            <span style={{
                position: "absolute", top: 3,
                left: on ? 23 : 3, width: 22, height: 22,
                borderRadius: 99, background: "#fff",
                transition: "left .15s",
            }} />
        </button>
    );
}

// ── Mode pill ─────────────────────────────────────────────────────────────────
function ModePill({ mode, active, onClick }: { mode: Mode; active: boolean; onClick: () => void }) {
    return (
        <button onClick={onClick} style={{
            minHeight: 44, padding: "0 16px", borderRadius: 99, border: "1px solid",
            borderColor: active ? "#4eb91e" : "#c3d1de",
            background: active ? "#e6f4e1" : "#fff",
            color: active ? "#0f5a08" : "#022449",
            font: "600 14px 'Figtree',sans-serif",
            cursor: "pointer", fontFamily: "inherit",
            display: "inline-flex", alignItems: "center",
        }}>
            {MODE_LABELS[mode]}
        </button>
    );
}

// ── Select ────────────────────────────────────────────────────────────────────
const selectStyle: React.CSSProperties = {
    flex: 1, minWidth: 120, minHeight: 48, border: "1px solid #b4c4d3",
    borderRadius: 10, background: "#fff", padding: "0 10px",
    font: "500 16px 'Figtree',sans-serif", color: "#022449",
    appearance: "none" as const, cursor: "pointer",
};

// ── Main component ────────────────────────────────────────────────────────────
export default function ProAvailabilityPage() {
    const [blocks, setBlocks] = useState<AvailBlock[]>([]);
    const [daysOff, setDaysOff] = useState<DayOff[]>([]);
    const [settings, setSettings] = useState<Settings>({
        sessionMinutes: 45, bufferMinutes: 15, acceptingPatients: true, sessionTypes: ["VIDEO"],
    });
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [addDayOffDate, setAddDayOffDate] = useState("");

    useEffect(() => {
        Promise.all([
            fetch("/api/proxy/physios/me").then(r => r.ok ? r.json() : null),
            fetch("/api/proxy/booking/days-off").then(r => r.ok ? r.json() : []),
        ]).then(([profile, dOff]) => {
            if (profile) {
                fetch(`/api/proxy/booking/availability/${profile.userId}`)
                    .then(r => r.ok ? r.json() : [])
                    .then((av: AvailBlock[]) => setBlocks(av));
                setSettings({
                    sessionMinutes: profile.sessionMinutes ?? 45,
                    bufferMinutes: profile.bufferMinutes ?? 15,
                    acceptingPatients: profile.acceptingPatients ?? true,
                    sessionTypes: profile.sessionTypes?.length ? profile.sessionTypes : ["VIDEO"],
                });
            }
            setDaysOff(dOff);
        }).catch(() => {});
    }, []);

    function dayBlocks(weekday: number) { return blocks.filter(b => b.weekday === weekday); }

    function toggleDay(weekday: number) {
        const has = dayBlocks(weekday).length > 0;
        if (has) {
            setBlocks(prev => prev.filter(b => b.weekday !== weekday));
        } else {
            setBlocks(prev => [...prev, { weekday, startMinute: 9 * 60, endMinute: 17 * 60, mode: "VIDEO" }]);
        }
    }

    function updateBlock(weekday: number, idx: number, patch: Partial<AvailBlock>) {
        setBlocks(prev => {
            const all = prev.filter(b => b.weekday === weekday);
            const updated = { ...all[idx]!, ...patch };
            return prev.map(b => {
                if (b.weekday !== weekday) return b;
                const i = prev.filter(x => x.weekday === weekday).indexOf(b);
                return i === idx ? updated : b;
            });
        });
    }

    function addBlock(weekday: number) {
        setBlocks(prev => [...prev, { weekday, startMinute: 18 * 60, endMinute: 21 * 60, mode: "VIDEO" }]);
    }

    function removeBlock(weekday: number, idx: number) {
        setBlocks(prev => {
            const toRemove = prev.filter(b => b.weekday === weekday)[idx];
            return prev.filter(b => b !== toRemove);
        });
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
        setSaving(true); setError(null);
        try {
            const [r1, r2] = await Promise.all([
                fetch("/api/proxy/booking/availability", {
                    method: "POST", headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ slots: blocks }),
                }),
                fetch("/api/proxy/physios/me/settings", {
                    method: "PATCH", headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(settings),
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

    // ── Shared: Settings card ─────────────────────────────────────────────────
    const settingsCard = (
        <div className="card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ font: "700 16px 'Figtree',sans-serif", color: "#022449" }}>Session length</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {SESSION_OPTS.map(n => (
                    <button key={n} onClick={() => setSettings(s => ({ ...s, sessionMinutes: n }))} style={{
                        minHeight: 44, padding: "0 16px", borderRadius: 99, border: "1px solid",
                        borderColor: settings.sessionMinutes === n ? "#4eb91e" : "#c3d1de",
                        background: settings.sessionMinutes === n ? "#e6f4e1" : "#fff",
                        color: settings.sessionMinutes === n ? "#0f5a08" : "#022449",
                        font: "600 14px 'Figtree',sans-serif", cursor: "pointer", fontFamily: "inherit",
                        display: "inline-flex", alignItems: "center",
                    }}>
                        {n} min
                    </button>
                ))}
            </div>
            <div style={{ font: "700 16px 'Figtree',sans-serif", color: "#022449", marginTop: 4 }}>Break between sessions</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {BUFFER_OPTS.map(n => (
                    <button key={n} onClick={() => setSettings(s => ({ ...s, bufferMinutes: n }))} style={{
                        minHeight: 44, padding: "0 16px", borderRadius: 99, border: "1px solid",
                        borderColor: settings.bufferMinutes === n ? "#4eb91e" : "#c3d1de",
                        background: settings.bufferMinutes === n ? "#e6f4e1" : "#fff",
                        color: settings.bufferMinutes === n ? "#0f5a08" : "#022449",
                        font: "600 14px 'Figtree',sans-serif", cursor: "pointer", fontFamily: "inherit",
                        display: "inline-flex", alignItems: "center",
                    }}>
                        {n === 0 ? "None" : `${n} min`}
                    </button>
                ))}
            </div>
            {/* Accepting patients toggle */}
            <div style={{ display: "flex", gap: 12, alignItems: "center", paddingTop: 12, borderTop: "1px solid #d9e3ec" }}>
                <Toggle on={settings.acceptingPatients} onToggle={() => setSettings(s => ({ ...s, acceptingPatients: !s.acceptingPatients }))} label="Accepting new patients" />
                <div>
                    <div style={{ font: "600 14px 'Figtree',sans-serif", color: "#022449" }}>Accepting new patients</div>
                    <div style={{ font: "400 12px 'Figtree',sans-serif", color: "#4f6478" }}>Turn off to pause bookings</div>
                </div>
            </div>
        </div>
    );

    // ── Shared: Days off card ─────────────────────────────────────────────────
    const daysOffCard = (
        <div className="card" style={{ padding: 16 }}>
            <div style={{ font: "700 16px 'Figtree',sans-serif", color: "#022449", marginBottom: 8 }}>Days off</div>
            {daysOff.length === 0 && (
                <div style={{ font: "400 14px 'Figtree',sans-serif", color: "#4f6478", marginBottom: 8 }}>No days off added.</div>
            )}
            {daysOff.map(d => (
                <div key={d.id} className="row" style={{ paddingLeft: 0 }}>
                    <span style={{ flex: 1, font: "500 15px 'Figtree',sans-serif", color: "#022449" }}>
                        {new Date(d.date).toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short" })}
                    </span>
                    <button onClick={() => handleRemoveDayOff(d.id)} className="btn2"
                        style={{ minHeight: 44, minWidth: 64, fontSize: 13, padding: "0 12px" }}>
                        Remove
                    </button>
                </div>
            ))}
            <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 10 }}>
                <input type="date" value={addDayOffDate} onChange={e => setAddDayOffDate(e.target.value)}
                    style={{ flex: 1, minHeight: 48, border: "1px solid #b4c4d3", borderRadius: 10, padding: "0 12px", font: "400 15px 'Figtree',sans-serif", color: "#022449", background: "#fff" }} />
                <button onClick={handleAddDayOff} disabled={!addDayOffDate} className="btn2"
                    style={{ minHeight: 48, padding: "0 16px", opacity: addDayOffDate ? 1 : 0.5 }}>
                    + Add a day off
                </button>
            </div>
        </div>
    );

    // ── Day cards ─────────────────────────────────────────────────────────────
    const dayCards = DAYS.map((dayName, weekday) => {
        const on = dayBlocks(weekday).length > 0;
        const bs = dayBlocks(weekday);
        return (
            <div key={weekday} className="card" style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: 12 }}>
                {/* Day name + toggle */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ font: "700 17px 'Figtree',sans-serif", color: "#022449" }}>{dayName}</span>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ font: "600 13px 'Figtree',sans-serif", color: "#4f6478" }}>
                            {on ? "Working" : "Day off"}
                        </span>
                        <Toggle on={on} onToggle={() => toggleDay(weekday)} label={`Toggle ${dayName}`} />
                    </div>
                </div>
                {/* Working: show time blocks */}
                {on && bs.map((b, idx) => (
                    <div key={idx} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                        {/* Start / End selects */}
                        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                            <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1, minWidth: 120 }}>
                                <label style={{ font: "600 13px 'Figtree',sans-serif", color: "#4f6478" }}>Start</label>
                                <select value={minutesToTime(b.startMinute)} onChange={e => updateBlock(weekday, idx, { startMinute: timeToMinutes(e.target.value) })} style={selectStyle}>
                                    {TIME_OPTIONS.map(t => <option key={t}>{t}</option>)}
                                </select>
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1, minWidth: 120 }}>
                                <label style={{ font: "600 13px 'Figtree',sans-serif", color: "#4f6478" }}>End</label>
                                <select value={minutesToTime(b.endMinute)} onChange={e => updateBlock(weekday, idx, { endMinute: timeToMinutes(e.target.value) })} style={selectStyle}>
                                    {TIME_OPTIONS.map(t => <option key={t}>{t}</option>)}
                                </select>
                            </div>
                        </div>
                        {/* Mode pills */}
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                            {MODES.map(m => (
                                <ModePill key={m} mode={m} active={b.mode === m}
                                    onClick={() => updateBlock(weekday, idx, { mode: m })} />
                            ))}
                            {bs.length > 1 && (
                                <button onClick={() => removeBlock(weekday, idx)} style={{
                                    minHeight: 44, padding: "0 14px", borderRadius: 10,
                                    border: "1px solid #e3b4b4", background: "#fff", color: "#9b1c1c",
                                    font: "600 13px 'Figtree',sans-serif", cursor: "pointer", fontFamily: "inherit",
                                }}>
                                    Remove
                                </button>
                            )}
                        </div>
                    </div>
                ))}
                {/* Add another time */}
                {on && (
                    <button onClick={() => addBlock(weekday)} className="btn2"
                        style={{ alignSelf: "flex-start", minHeight: 40, fontSize: 13, padding: "0 14px" }}>
                        + Add time
                    </button>
                )}
            </div>
        );
    });

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {/* Header */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
                <h1 style={{ font: "700 24px 'Figtree',sans-serif", margin: 0, color: "#022449" }}>Availability</h1>
                {/* Desktop: save button in header */}
                <button className="btn hidden md:inline-flex" onClick={handleSave} disabled={saving}
                    style={{ opacity: saving ? 0.7 : 1 }}>
                    {saving ? "Saving…" : saved ? "Saved ✓" : "Save availability"}
                </button>
            </div>

            {error && (
                <div style={{ padding: "10px 14px", background: "#fef2f2", border: "1px solid #fca5a5", borderRadius: 10, color: "#b91c1c", font: "14px 'Figtree',sans-serif" }}>
                    {error}
                </div>
            )}

            {/* Mobile: settings card first */}
            <div className="md:hidden">{settingsCard}</div>

            {/* Main layout */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>
                {/* Day cards column */}
                <div style={{ flex: "1 1 320px", display: "flex", flexDirection: "column", gap: 12 }}>
                    {dayCards}
                    {/* Mobile: days-off card after days */}
                    <div className="md:hidden">{daysOffCard}</div>
                </div>

                {/* Desktop: right column — settings + days off */}
                <div className="hidden md:flex" style={{ flex: "0 0 300px", flexDirection: "column", gap: 16 }}>
                    {settingsCard}
                    {daysOffCard}
                </div>
            </div>

            {/* Mobile: sticky save button */}
            <div className="md:hidden" style={{
                position: "sticky", bottom: 0,
                background: "#fff", borderTop: "1px solid #d9e3ec",
                padding: "12px 16px",
                paddingBottom: "calc(12px + env(safe-area-inset-bottom))",
                marginLeft: -16, marginRight: -16,
                zIndex: 10,
            }}>
                <button className="btn" onClick={handleSave} disabled={saving}
                    style={{ width: "100%", minHeight: 48, opacity: saving ? 0.7 : 1 }}>
                    {saving ? "Saving…" : saved ? "Saved ✓" : "Save availability"}
                </button>
            </div>
        </div>
    );
}
