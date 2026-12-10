"use client";

import { useState } from "react";
import { FREQUENCY_OPTIONS, frequencyLabel } from "@physio/shared";

// Edit the dose of an exercise already in a patient's programme: sets, reps,
// hold, how often, and a note. Saves straight to the programme.

const F = "'Figtree', system-ui, sans-serif";
const NAVY = "#022449";
const MUTED = "#4f6478";
const BORDER = "#d9e3ec";

export type EditableItem = {
    id: string;
    sets: number | null;
    reps: number | null;
    holdSeconds: number | null;
    frequency: string;
    notes?: string | null | undefined;
};

export type Dose = { sets: number; reps: number; holdSeconds: number; frequency: string; notes: string };

/** "3 sets × 10 reps · hold 5s · Daily" */
export function doseText(i: { sets: number | null; reps: number | null; holdSeconds?: number | null; frequency?: string | null }): string {
    return [
        i.sets ? `${i.sets} set${i.sets === 1 ? "" : "s"}` : "",
        i.reps ? `${i.reps} rep${i.reps === 1 ? "" : "s"}` : "",
    ].filter(Boolean).join(" × ")
        + (i.holdSeconds ? ` · hold ${i.holdSeconds}s` : "")
        + (i.frequency ? ` · ${frequencyLabel(i.frequency)}` : "");
}

export function Stepper({ label, value, min, max, step = 1, onChange }: {
    label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void;
}) {
    const clamp = (v: number) => Math.min(max, Math.max(min, Number.isFinite(v) ? Math.round(v) : min));
    const btn: React.CSSProperties = {
        width: 40, height: 40, flexShrink: 0, borderRadius: 10, border: `1px solid ${BORDER}`, background: "#fff",
        color: NAVY, font: `700 20px ${F}`, cursor: "pointer", touchAction: "manipulation",
    };
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
            <span style={{ font: `600 12px ${F}`, color: MUTED }}>{label}</span>
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <button type="button" aria-label={`Fewer ${label.toLowerCase()}`} style={btn} disabled={value <= min}
                    onClick={() => onChange(clamp(value - step))}>−</button>
                <input type="number" inputMode="numeric" aria-label={label} value={value} min={min} max={max}
                    onChange={e => onChange(clamp(Number(e.target.value)))}
                    style={{ width: 52, minWidth: 0, height: 40, textAlign: "center", border: `1px solid ${BORDER}`, borderRadius: 10, font: `600 16px ${F}`, color: NAVY, boxSizing: "border-box" }} />
                <button type="button" aria-label={`More ${label.toLowerCase()}`} style={btn} disabled={value >= max}
                    onClick={() => onChange(clamp(value + step))}>+</button>
            </div>
        </div>
    );
}

export function FrequencySelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
    const current = frequencyLabel(value);
    const options: string[] = [...FREQUENCY_OPTIONS];
    if (current && !options.includes(current)) options.unshift(current);
    return (
        <label style={{ display: "flex", flexDirection: "column", gap: 4, font: `600 12px ${F}`, color: MUTED }}>
            How often
            <select value={current} onChange={e => onChange(e.target.value)}
                style={{ height: 40, border: `1px solid ${BORDER}`, borderRadius: 10, padding: "0 10px", font: `500 15px ${F}`, color: NAVY, background: "#fff" }}>
                {options.map(o => <option key={o} value={o}>{o}</option>)}
            </select>
        </label>
    );
}

/** Inline form. Calls onSaved with the item as the server returns it. */
export default function ProgramItemEditor<T extends EditableItem>({ programId, item, onSaved, onCancel }: {
    programId: string;
    item: T;
    onSaved: (updated: T) => void;
    onCancel: () => void;
}) {
    const [dose, setDose] = useState<Dose>({
        sets: item.sets ?? 3,
        reps: item.reps ?? 10,
        holdSeconds: item.holdSeconds ?? 0,
        frequency: frequencyLabel(item.frequency) || "Daily",
        notes: item.notes ?? "",
    });
    const [saving, setSaving] = useState(false);
    const [err, setErr] = useState("");
    const set = <K extends keyof Dose>(k: K, v: Dose[K]) => setDose(d => ({ ...d, [k]: v }));

    async function save() {
        setSaving(true); setErr("");
        try {
            const r = await fetch(`/api/proxy/programs/${programId}/items/${item.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...dose, notes: dose.notes.trim() || null }),
            });
            const body = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error((body as { message?: string }).message ?? "Could not save. Please try again.");
            onSaved({ ...item, ...(body as Partial<T>) });
        } catch (e) {
            setErr((e as Error).message);
        } finally {
            setSaving(false);
        }
    }

    return (
        <div style={{ marginTop: 10, padding: 12, borderRadius: 12, background: "#f4f8fb", border: `1px solid ${BORDER}`, display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                <Stepper label="Sets" value={dose.sets} min={1} max={20} onChange={v => set("sets", v)} />
                <Stepper label="Reps" value={dose.reps} min={1} max={100} onChange={v => set("reps", v)} />
                <Stepper label="Hold (seconds)" value={dose.holdSeconds} min={0} max={300} step={5} onChange={v => set("holdSeconds", v)} />
            </div>
            <FrequencySelect value={dose.frequency} onChange={v => set("frequency", v)} />
            <label style={{ display: "flex", flexDirection: "column", gap: 4, font: `600 12px ${F}`, color: MUTED }}>
                Note for the patient (optional)
                <input value={dose.notes} maxLength={500} onChange={e => set("notes", e.target.value)}
                    placeholder="e.g. Stop if the pain goes above 5/10"
                    style={{ height: 40, border: `1px solid ${BORDER}`, borderRadius: 10, padding: "0 10px", font: `400 15px ${F}`, color: NAVY }} />
            </label>
            {err && <p role="alert" style={{ margin: 0, font: `500 13px ${F}`, color: "#b91c1c" }}>{err}</p>}
            <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn" onClick={save} disabled={saving} style={{ flex: 1, minHeight: 44 }}>
                    {saving ? "Saving…" : "Save changes"}
                </button>
                <button type="button" onClick={onCancel} disabled={saving}
                    style={{ flex: "0 0 auto", minHeight: 44, padding: "0 16px", borderRadius: 10, border: `1px solid ${BORDER}`, background: "#fff", color: NAVY, font: `600 14px ${F}`, cursor: "pointer" }}>
                    Cancel
                </button>
            </div>
        </div>
    );
}
