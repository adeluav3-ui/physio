"use client";

import { Check, ChevronRight, Circle, Loader2 } from "lucide-react";
import { TRIAL_RATING_LABELS, type TrialRating } from "@physio/shared";
import { StatusChip } from "@physio/ui";
import { ExerciseAnimation, doseLine, type LibExercise } from "@/components/exercise-plan";

export type Trial = {
    id: string;
    exerciseId: string;
    status: "SENT" | "OPENED" | "DONE" | "CANCELLED";
    sets: number | null;
    reps: number | null;
    holdSeconds: number | null;
    note: string | null;
    sentAt: string;
    openedAt: string | null;
    feel: TrialRating | null;
    painScore: number | null;
    feedbackNote: string | null;
    feedbackAt: string | null;
    exercise: LibExercise;
};

function Step({ done, active, children }: { done: boolean; active?: boolean; children: React.ReactNode }) {
    return (
        <li style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 36, font: `600 15px 'Figtree',sans-serif`, color: done || active ? "#022449" : "#4f6478" }}>
            <span aria-hidden style={{ width: 24, height: 24, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", flex: "none", background: done ? "#1b7d0e" : "#eef3f8", color: done ? "#fff" : "#4f6478" }}>
                {done ? <Check size={14} strokeWidth={3} /> : active ? <Loader2 size={14} strokeWidth={2} className="r-spin" /> : <Circle size={8} strokeWidth={2} />}
            </span>
            {children}
            <span className="r-sr-only">{done ? "(done)" : active ? "(in progress)" : ""}</span>
        </li>
    );
}

const RATING_TONE: Record<TrialRating, { bg: string; fg: string; border: string }> = {
    easy: { bg: "#e6f4e1", fg: "#0f5a08", border: "#b6dcc2" },
    okay: { bg: "#fdf1d8", fg: "#7a4f00", border: "#ecd9a8" },
    painful: { bg: "#fde8e8", fg: "#8f1d1d", border: "#e3b4b4" },
};

/**
 * "Try first" state for the exercise the professional sent: waiting (sent,
 * opened, waiting to try), then the patient's feedback and what to do next.
 * Rendered inline so the call stays visible above it.
 */
export function TrialPanel({ trial, patientFirstName, onCancel, cancelling, onAddToPlan, onEditDose, onEasier, onSendAgain, onSkip }: {
    trial: Trial;
    patientFirstName: string;
    onCancel: () => void;
    cancelling: boolean;
    onAddToPlan: () => void;
    onEditDose: () => void;
    onEasier: () => void;
    onSendAgain: () => void;
    onSkip: () => void;
}) {
    const done = trial.status === "DONE";
    const dose = doseLine(trial);
    const her = patientFirstName || "the patient";
    return (
        <section aria-labelledby="trial-title" aria-live="polite" className="r-card" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14, borderColor: done ? "#b6dcc2" : undefined }}>
            <div>
                <h3 id="trial-title" style={{ font: "700 18px 'Figtree',sans-serif", margin: 0 }}>{trial.exercise.name}</h3>
                <p className="muted" style={{ font: "400 14px 'Figtree',sans-serif", margin: "2px 0 0" }}>
                    {done ? `${her} tried it` : `Sent to ${her}`}{dose ? ` · ${dose}` : ""}
                </p>
            </div>

            {!done && (
                <>
                    <ExerciseAnimation ex={trial.exercise} />
                    <ol style={{ listStyle: "none", margin: 0, padding: "4px 0", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 2 }}>
                        <Step done>Sent to {her}&apos;s phone</Step>
                        <Step done={trial.status === "OPENED"} active={trial.status === "SENT"}>{trial.status === "OPENED" ? "Opened" : "Waiting for it to open"}</Step>
                        <Step done={false} active={trial.status === "OPENED"}>Waiting for {her} to try it</Step>
                    </ol>
                    <p className="muted" style={{ font: "400 14px/1.45 'Figtree',sans-serif", margin: 0 }}>
                        {her} can try it now, during the call. You will see how it felt here. Nothing is added to the plan yet.
                    </p>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <button type="button" className="btn btn2" style={{ flex: "1 1 140px" }} onClick={onCancel} disabled={cancelling}>{cancelling ? "Cancelling…" : "Cancel"}</button>
                        <button type="button" className="btn" style={{ flex: "1 1 140px" }} disabled aria-disabled="true" title="Available once feedback arrives">Add to plan</button>
                    </div>
                </>
            )}

            {done && trial.feel && (
                <>
                    <div style={{ padding: 14, borderRadius: 12, background: RATING_TONE[trial.feel].bg, border: `1px solid ${RATING_TONE[trial.feel].border}`, color: RATING_TONE[trial.feel].fg }}>
                        <div style={{ font: "500 13px 'Figtree',sans-serif" }}>How it felt</div>
                        <div style={{ font: "700 17px 'Figtree',sans-serif" }}>{TRIAL_RATING_LABELS[trial.feel].label}</div>
                        {trial.feedbackNote && <p style={{ font: "400 15px/1.45 'Figtree',sans-serif", margin: "6px 0 0", color: "#022449" }}>&ldquo;{trial.feedbackNote}&rdquo;</p>}
                        {trial.painScore !== null && <div style={{ marginTop: 8 }}><StatusChip>Pain {trial.painScore} / 10</StatusChip></div>}
                    </div>
                    <div>
                        <div className="r-label">What would you like to do?</div>
                        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8 }}>
                            {[["Edit sets and reps", onEditDose], ["Try an easier version", onEasier], ["Send again after adjusting", onSendAgain]].map(([label, fn]) => (
                                <button key={label as string} type="button" className="trial-option" onClick={fn as () => void}>
                                    {label as string}<ChevronRight size={20} strokeWidth={2} aria-hidden />
                                </button>
                            ))}
                        </div>
                    </div>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <button type="button" className="btn btn2" style={{ flex: "1 1 140px" }} onClick={onSkip}>Skip exercise</button>
                        <button type="button" className="btn" style={{ flex: "1 1 140px" }} onClick={onAddToPlan}>Add to plan</button>
                    </div>
                </>
            )}
        </section>
    );
}
