"use client";

import { useEffect, type ReactNode } from "react";
import ExerciseMedia from "@/components/exercise-media";

// The exercise detail view shared by the professional library (read only, with
// "Send feedback") and the admin library (with "Edit exercise").

const F = "'Figtree',sans-serif";
const NAVY = "#022449";

export type DetailExercise = {
    id: string;
    csvId: string | null;
    name: string;
    region: string;
    joint: string | null;
    purpose: string | null;
    goal: string | null;
    conditions: string | null;
    position: string | null;
    howTo: string | null;
    dose: string | null;
    progression: string | null;
    precautions: string | null;
    equipment: string | null;
    poseKey: string | null;
    poseData: unknown;
    videoUrl: string | null;
    instructions: string | null;
    cues: string;
    contraindications: string | null;
    clinicalReview: boolean;
};

export function StatusBadge({ reviewed }: { reviewed: boolean }) {
    return reviewed ? (
        <span style={{ padding: "2px 8px", borderRadius: 6, font: `600 11px ${F}`, background: "#f0fdf4", color: "#166534", border: "1px solid #bbf7d0" }}>Reviewed</span>
    ) : (
        <span style={{ padding: "2px 8px", borderRadius: 6, font: `600 11px ${F}`, background: "#fdf1d8", color: "#92400e", border: "1px solid #fcd34d" }}>Draft: needs review</span>
    );
}

export function NoMedia() {
    return (
        <div style={{ width: "100%", aspectRatio: "4/3", background: "#dfe8f0", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span style={{ font: `400 13px ${F}`, color: "#7a93a8" }}>No animation or video yet</span>
        </div>
    );
}

function Section({ title, text }: { title: string; text: string | null | undefined }) {
    if (!text || !text.trim()) return null;
    return (
        <div style={{ marginTop: 14 }}>
            <h3 style={{ font: `700 13px ${F}`, color: NAVY, margin: "0 0 4px", textTransform: "uppercase", letterSpacing: ".03em" }}>{title}</h3>
            <p style={{ font: `400 14px/1.55 ${F}`, color: "#1f3b57", margin: 0, whiteSpace: "pre-line" }}>{text}</p>
        </div>
    );
}

export function Overlay({ children, onClose, label }: { children: ReactNode; onClose: () => void; label: string }) {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
        document.addEventListener("keydown", onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
    }, [onClose]);
    return (
        <div role="dialog" aria-modal="true" aria-label={label} onClick={onClose} style={{
            position: "fixed", inset: 0, zIndex: 50, background: "rgba(2,36,73,.45)",
            display: "flex", alignItems: "center", justifyContent: "center", padding: 12,
        }}>
            <div onClick={e => e.stopPropagation()} style={{
                background: "#fff", width: "100%", maxWidth: 720, maxHeight: "calc(100dvh - 24px)", overflowY: "auto",
                borderRadius: 16, boxShadow: "0 8px 30px rgba(2,36,73,.25)",
            }}>
                {children}
            </div>
        </div>
    );
}

/**
 * Full details of one exercise in an overlay: animation and/or video, then every
 * text field. `footer` holds the screen's own actions (feedback, edit, …).
 */
export default function ExerciseDetail({ ex, onClose, footer, note = "View only", initialView = "animation" }: {
    ex: DetailExercise;
    onClose: () => void;
    footer?: ReactNode;
    /** Small grey text beside the review badge. */
    note?: string;
    /** "video" opens straight onto the video and plays it. */
    initialView?: "animation" | "video";
}) {
    return (
        <Overlay onClose={onClose} label={ex.name}>
            <div style={{ position: "sticky", top: 0, zIndex: 20, background: "#fff", padding: "14px 18px", borderBottom: "1px solid #e8f0f7", display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ font: `700 18px ${F}`, color: NAVY }}>{ex.name}</div>
                    <div style={{ font: `400 12px ${F}`, color: "#7a93a8", marginTop: 2 }}>
                        {[ex.csvId, ex.joint ?? ex.region, ex.purpose].filter(Boolean).join(" · ")}
                    </div>
                </div>
                <button type="button" onClick={onClose} aria-label="Close" style={{ border: "none", background: "#f0f4f8", borderRadius: 8, width: 34, height: 34, cursor: "pointer", font: `600 18px ${F}`, color: NAVY }}>×</button>
            </div>
            <div style={{ padding: "14px 18px 0" }}>
                <ExerciseMedia name={ex.name} poseKey={ex.poseKey} poseData={ex.poseData} videoUrl={ex.videoUrl}
                    initial={initialView} fallback={<NoMedia />} />
            </div>
            <div style={{ padding: "6px 18px 18px" }}>
                <div style={{ marginTop: 12, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <StatusBadge reviewed={ex.clinicalReview} />
                    {note && <span style={{ font: `400 12px ${F}`, color: "#7a93a8" }}>{note}</span>}
                </div>
                <Section title="Goal" text={ex.goal} />
                <Section title="Dose" text={ex.dose} />
                <Section title="Starting position" text={ex.position} />
                <Section title="How to do it" text={ex.howTo} />
                <Section title="Instructions" text={ex.instructions} />
                <Section title="Stop if / precautions" text={ex.precautions} />
                <Section title="Contraindications" text={ex.contraindications} />
                <Section title="Equipment" text={ex.equipment} />
                <Section title="Conditions / indications" text={ex.conditions} />
                <Section title="Progression" text={ex.progression} />
                <Section title="Clinical cues" text={ex.cues} />
            </div>
            {footer && (
                <div style={{ position: "sticky", bottom: 0, background: "#fff", borderTop: "1px solid #e8f0f7", padding: "12px 18px", display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                    {footer}
                </div>
            )}
        </Overlay>
    );
}
