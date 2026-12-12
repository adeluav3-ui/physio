"use client";

import { useEffect, useRef, useState } from "react";
import { TRIAL_RATINGS, TRIAL_RATING_LABELS, type TrialRating } from "@physio/shared";
import { BottomSheet, Pill, PillRow } from "@physio/ui";
import { ExerciseAnimation, doseLine, howToText, type LibExercise } from "@/components/exercise-plan";

type Trial = {
    id: string;
    status: "SENT" | "OPENED" | "DONE" | "CANCELLED";
    sets: number | null;
    reps: number | null;
    holdSeconds: number | null;
    note: string | null;
    feedbackAt: string | null;
    exercise: LibExercise & { contraindications?: string | null };
};

const TONE: Record<TrialRating, { bg: string; border: string }> = {
    easy: { bg: "#e6f4e1", border: "#1b7d0e" },
    okay: { bg: "#fdf1d8", border: "#b7791f" },
    painful: { bg: "#fde8e8", border: "#b42318" },
};

/**
 * "Try this exercise now": shown to the patient when their specialist sends an
 * exercise during the session. Nothing is added to their plan. They rate it
 * Easy / Some discomfort / Painful, optionally add a pain score and a comment.
 */
export function TryExercise({ appointmentId, active, specialistName }: { appointmentId: string; active: boolean; specialistName?: string | undefined }) {
    const [trial, setTrial] = useState<Trial | null>(null);
    const [rating, setRating] = useState<TrialRating | null>(null);
    const [pain, setPain] = useState<number | null>(null);
    const [comment, setComment] = useState("");
    const [sending, setSending] = useState(false);
    const [err, setErr] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const handled = useRef(new Set<string>());
    const current = useRef<string | null>(null);

    useEffect(() => {
        if (!active) return;
        const poll = () => {
            fetch(`/api/proxy/sessions/${appointmentId}/trials`).then(r => (r.ok ? (r.json() as Promise<Trial[]>) : [])).then(list => {
                const showing = current.current ? list.find(t => t.id === current.current) : null;
                if (showing?.status === "CANCELLED") {
                    handled.current.add(showing.id);
                    current.current = null;
                    setTrial(null);
                    setNotice("Your specialist cancelled that exercise. You don't need to do it.");
                    return;
                }
                if (current.current) return;
                const next = list.find(t => (t.status === "SENT" || t.status === "OPENED") && !handled.current.has(t.id));
                if (!next) return;
                current.current = next.id;
                setTrial(next); setRating(null); setPain(null); setComment(""); setErr(null); setNotice(null);
                if (next.status === "SENT") void fetch(`/api/proxy/sessions/${appointmentId}/trials/${next.id}/open`, { method: "POST" });
            }).catch(() => {});
        };
        poll();
        const t = setInterval(poll, 4000);
        return () => clearInterval(t);
    }, [active, appointmentId]);

    async function submit() {
        if (!trial || !rating) return;
        setSending(true); setErr(null);
        try {
            const r = await fetch(`/api/proxy/sessions/${appointmentId}/trials/${trial.id}/feedback`, {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ rating, ...(pain !== null && { painScore: pain }), ...(comment.trim() && { comment: comment.trim() }) }),
            });
            if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { message?: string }).message ?? "Could not send. Try again.");
            handled.current.add(trial.id);
            current.current = null;
            setTrial(null);
            setNotice("Thanks. Your specialist can see how it felt.");
        } catch (e) {
            setErr((e as Error).message);
        } finally {
            setSending(false);
        }
    }

    const who = specialistName ?? "Your specialist";
    const dose = trial ? doseLine(trial) : "";
    return (
        <>
            <BottomSheet open={!!trial} onClose={() => { /* must answer or wait; closing hides until next poll */ if (trial) { handled.current.add(trial.id); current.current = null; setTrial(null); } }}
                title="Try this exercise now" closeLabel="Later"
                description={`${who} wants to see how it feels before adding it to your plan.`}
                footer={<button type="button" className="btn" disabled={!rating || sending} onClick={() => void submit()}>{sending ? "Sending…" : "Send feedback"}</button>}>
                {trial && (
                    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16 }}>
                        <div className="r-card" style={{ padding: 12 }}>
                            <ExerciseAnimation ex={trial.exercise} />
                            <h3 style={{ font: "700 17px 'Figtree',sans-serif", margin: "12px 0 2px" }}>{trial.exercise.name}</h3>
                            <p className="muted" style={{ font: "400 15px 'Figtree',sans-serif", margin: 0 }}>
                                {dose ? `${dose}. ` : ""}Try a few reps. Stop if it hurts.
                            </p>
                            {trial.note && <p style={{ font: "400 15px 'Figtree',sans-serif", margin: "6px 0 0" }}>{trial.note}</p>}
                            {howToText(trial.exercise) && <p style={{ font: "400 14px/1.5 'Figtree',sans-serif", margin: "8px 0 0" }}>{howToText(trial.exercise)}</p>}
                        </div>
                        <fieldset style={{ border: 0, margin: 0, padding: 0, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8 }}>
                            <legend style={{ font: "600 16px 'Figtree',sans-serif", marginBottom: 8 }}>How did it feel?</legend>
                            {TRIAL_RATINGS.map(r => (
                                <button key={r} type="button" role="radio" aria-checked={rating === r} onClick={() => setRating(r)}
                                    style={{
                                        display: "block", width: "100%", textAlign: "left", minHeight: 64, padding: "12px 16px", borderRadius: 14, cursor: "pointer",
                                        border: `${rating === r ? 2 : 1}px solid ${rating === r ? TONE[r].border : "var(--line-strong)"}`,
                                        background: rating === r ? TONE[r].bg : "#fff", color: "var(--navy)", font: "inherit",
                                    }}>
                                    <span style={{ display: "block", font: "700 16px 'Figtree',sans-serif" }}>{TRIAL_RATING_LABELS[r].label}</span>
                                    <span className="muted" style={{ display: "block", font: "400 14px 'Figtree',sans-serif" }}>{TRIAL_RATING_LABELS[r].sub}</span>
                                </button>
                            ))}
                        </fieldset>
                        <div>
                            <div className="r-label" id="try-pain">Pain score (optional): 0 = no pain, 10 = worst pain</div>
                            <PillRow scroll label="Pain score, 0 to 10">
                                {Array.from({ length: 11 }, (_, n) => (
                                    <Pill key={n} pressed={pain === n} onClick={() => setPain(pain === n ? null : n)} style={{ minWidth: 44, padding: 0 }} aria-label={`Pain ${n}`}>{n}</Pill>
                                ))}
                            </PillRow>
                        </div>
                        <div>
                            <label className="r-label" htmlFor="try-comment">Anything to tell your specialist? (optional)</label>
                            <textarea id="try-comment" className="r-textarea" style={{ minHeight: 80 }} value={comment} onChange={e => setComment(e.target.value)} maxLength={1000} />
                        </div>
                        {err && <p role="alert" style={{ margin: 0, color: "#8f1d1d", font: "500 14px 'Figtree',sans-serif" }}>{err}</p>}
                    </div>
                )}
            </BottomSheet>
            {notice && (
                <div role="status" className="sess-toast" style={{ top: "auto", bottom: 96 }}>
                    <span style={{ flex: 1, font: "500 15px 'Figtree',sans-serif" }}>{notice}</span>
                    <button type="button" className="r-icon-btn" style={{ color: "#fff" }} aria-label="Dismiss" onClick={() => setNotice(null)}>×</button>
                </div>
            )}
        </>
    );
}
