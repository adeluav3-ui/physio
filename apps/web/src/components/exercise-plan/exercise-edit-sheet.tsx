"use client";

import { useEffect, useState } from "react";
import { FREQUENCY_OPTIONS, frequencyLabel } from "@physio/shared";
import { BottomSheet, Select } from "@physio/ui";
import { DoseFields } from "./exercise-preview";
import type { Dose, PlanDraftItem } from "./types";

/** Edit one plan item: sets, reps, hold, how often and the note. */
export function ExerciseEditSheet({ item, open, onClose, onSave, onRemove, onPreview, saving, error, saveLabel = "Save changes" }: {
    item: PlanDraftItem | null;
    open: boolean;
    onClose: () => void;
    onSave: (dose: Dose) => void;
    onRemove?: (() => void) | undefined;
    onPreview?: (() => void) | undefined;
    saving?: boolean | undefined;
    error?: string | null | undefined;
    saveLabel?: string | undefined;
}) {
    const [dose, setDose] = useState<Dose | null>(null);
    useEffect(() => {
        if (item) setDose({ sets: item.sets, reps: item.reps, holdSeconds: item.holdSeconds, frequency: frequencyLabel(item.frequency) || "Daily", notes: item.notes });
    }, [item]);
    if (!item || !dose) return null;
    const options: string[] = [...FREQUENCY_OPTIONS];
    if (dose.frequency && !options.includes(dose.frequency)) options.unshift(dose.frequency);

    return (
        <BottomSheet open={open} onClose={onClose} title={item.name} description="Edit sets, reps and how often"
            footer={<>
                {onRemove && <button type="button" className="btn btn3" onClick={onRemove} disabled={saving}>Remove</button>}
                <button type="button" className="btn r-grow" onClick={() => onSave(dose)} disabled={saving}>{saving ? "Saving…" : saveLabel}</button>
            </>}>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16 }}>
                <DoseFields dose={dose} onChange={setDose} idPrefix={`ed-${item.exerciseId}`} />
                <Select label="How often" value={dose.frequency} onChange={e => setDose({ ...dose, frequency: e.target.value })}>
                    {options.map(o => <option key={o} value={o}>{o}</option>)}
                </Select>
                {onPreview && <button type="button" className="btn btn2" onClick={onPreview}>Preview exercise</button>}
                {error && <p role="alert" style={{ margin: 0, font: "500 14px 'Figtree',sans-serif", color: "#8f1d1d" }}>{error}</p>}
            </div>
        </BottomSheet>
    );
}
