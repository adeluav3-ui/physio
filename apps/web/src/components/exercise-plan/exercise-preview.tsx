"use client";

import { type ReactNode } from "react";
import { BottomSheet, Stepper } from "@physio/ui";
import ExerciseMedia from "@/components/exercise-media";
import { difficultyLabel, howToText, type Dose, type LibExercise } from "./types";

export function MediaFallback() {
    return (
        <div style={{ aspectRatio: "4 / 3", borderRadius: 12, background: "#e3f1f6", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span className="muted" style={{ font: "400 14px 'Figtree',sans-serif" }}>No animation or video yet</span>
        </div>
    );
}

/** Looping animation (or video) for one exercise. */
export function ExerciseAnimation({ ex }: { ex: LibExercise }) {
    return (
        <div style={{ borderRadius: 12, overflow: "hidden" }}>
            <ExerciseMedia key={ex.id} name={ex.name} poseKey={ex.poseKey} poseData={ex.poseData} videoUrl={ex.videoUrl} fallback={<MediaFallback />} />
        </div>
    );
}

/** Sets, Reps and Hold steppers plus the note to the patient. */
export function DoseFields({ dose, onChange, idPrefix = "dose" }: { dose: Dose; onChange: (d: Dose) => void; idPrefix?: string }) {
    return (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
                <Stepper label="Sets" value={dose.sets} min={1} max={20} onChange={v => onChange({ ...dose, sets: v })} />
                <Stepper label="Reps" value={dose.reps} min={1} max={100} onChange={v => onChange({ ...dose, reps: v })} />
                <Stepper label="Hold (s)" value={dose.holdSeconds} min={0} max={300} step={5} onChange={v => onChange({ ...dose, holdSeconds: v })} />
            </div>
            <div>
                <label className="r-label" htmlFor={`${idPrefix}-note`}>Note to patient (optional)</label>
                <textarea id={`${idPrefix}-note`} className="r-textarea" style={{ minHeight: 80 }} maxLength={500}
                    value={dose.notes} onChange={e => onChange({ ...dose, notes: e.target.value })}
                    placeholder="e.g. Stop if you feel sharp pain." />
            </div>
        </div>
    );
}

/**
 * Preview sheet: animation, how-to, the dose and the screen's actions
 * (session: Send to patient to try first, Patient view, Add to plan).
 */
export function ExercisePreviewSheet({ ex, open, onClose, dose, onDoseChange, actions, subtitle, hideReviewNote }: {
    ex: LibExercise | null;
    open: boolean;
    onClose: () => void;
    dose: Dose;
    onDoseChange: (d: Dose) => void;
    actions: ReactNode;
    subtitle?: string | undefined;
    /** Hide the "Draft exercise" line (screens where every library exercise may be sent). */
    hideReviewNote?: boolean | undefined;
}) {
    if (!ex) return null;
    const how = howToText(ex);
    return (
        <BottomSheet open={open} onClose={onClose} title={ex.name}
            description={subtitle ?? `${ex.region} · ${difficultyLabel(ex.difficulty)}`} footer={actions}>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16 }}>
                <ExerciseAnimation ex={ex} />
                {how && (
                    <div>
                        <h3 style={{ font: "700 15px 'Figtree',sans-serif", margin: "0 0 4px" }}>How it is done</h3>
                        <p style={{ font: "400 15px/1.5 'Figtree',sans-serif", margin: 0, whiteSpace: "pre-line" }}>{how}</p>
                    </div>
                )}
                {ex.precautions && (
                    <p style={{ font: "400 14px/1.45 'Figtree',sans-serif", margin: 0, padding: "10px 12px", borderRadius: 10, background: "#fdf1d8", color: "#7a4f00" }}>
                        <b>Stop if:</b> {ex.precautions}
                    </p>
                )}
                {!ex.clinicalReview && !hideReviewNote && (
                    <p className="r-label" style={{ margin: 0, fontWeight: 500 }}>Draft exercise: not yet clinically reviewed.</p>
                )}
                <DoseFields dose={dose} onChange={onDoseChange} idPrefix={`pv-${ex.id}`} />
            </div>
        </BottomSheet>
    );
}
