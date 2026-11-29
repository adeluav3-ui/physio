"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";

function StarRating({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
    return (
        <div>
            <div style={{ font: "500 13px 'Figtree',sans-serif", marginBottom: "6px" }}>{label}</div>
            <div style={{ display: "flex", gap: "6px" }}>
                {[1, 2, 3, 4, 5].map(n => (
                    <button
                        key={n}
                        type="button"
                        onClick={() => onChange(n)}
                        style={{
                            fontSize: "24px",
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            color: n <= value ? "#f59e0b" : "#d1d5db",
                            padding: "2px",
                        }}
                        aria-label={`${n} star${n !== 1 ? "s" : ""}`}
                    >
                        ★
                    </button>
                ))}
            </div>
        </div>
    );
}

export default function PhysioFeedbackPage() {
    const params = useParams<{ id: string }>();
    const router = useRouter();

    const [overallRating, setOverallRating] = useState(0);
    const [communicationRating, setCommunicationRating] = useState(0);
    const [whatWentWell, setWhatWentWell] = useState("");
    const [whatCouldImprove, setWhatCouldImprove] = useState("");
    const [wouldRecommend, setWouldRecommend] = useState<boolean | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function submit() {
        setSubmitting(true);
        setError(null);
        try {
            const res = await fetch("/api/proxy/feedback", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    formType: "SPECIALIST_SESSION",
                    appointmentId: params.id,
                    overallRating: overallRating || undefined,
                    communicationRating: communicationRating || undefined,
                    whatWentWell: whatWentWell.trim() || undefined,
                    whatCouldImprove: whatCouldImprove.trim() || undefined,
                    wouldRecommend: wouldRecommend ?? undefined,
                }),
            });
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                throw new Error((data as { message?: string }).message ?? `HTTP ${res.status}`);
            }
            router.push("/pro");
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div style={{ maxWidth: "480px", margin: "0 auto", padding: "32px 20px", fontFamily: "'Figtree',system-ui,sans-serif", color: "#022449" }}>
            <h1 style={{ font: "700 24px 'Figtree',sans-serif", margin: "0 0 6px" }}>How did the session go?</h1>
            <p className="muted" style={{ font: "400 14px 'Figtree',sans-serif", margin: "0 0 24px" }}>
                Your feedback helps us improve the platform. It takes about a minute.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                <StarRating value={overallRating} onChange={setOverallRating} label="Overall session rating" />
                <StarRating value={communicationRating} onChange={setCommunicationRating} label="Patient communication & engagement" />

                <div>
                    <label style={{ display: "block", font: "500 13px 'Figtree',sans-serif", marginBottom: "6px" }}>
                        What went well? <span className="muted">(optional)</span>
                    </label>
                    <textarea
                        value={whatWentWell}
                        onChange={e => setWhatWentWell(e.target.value)}
                        placeholder="e.g. Patient was engaged, platform was smooth…"
                        style={{ width: "100%", minHeight: "80px", padding: "10px 12px", border: "1px solid #c8d8e6", borderRadius: "10px", font: "400 14px 'Figtree',sans-serif", resize: "vertical", boxSizing: "border-box" }}
                    />
                </div>

                <div>
                    <label style={{ display: "block", font: "500 13px 'Figtree',sans-serif", marginBottom: "6px" }}>
                        What could be improved? <span className="muted">(optional)</span>
                    </label>
                    <textarea
                        value={whatCouldImprove}
                        onChange={e => setWhatCouldImprove(e.target.value)}
                        placeholder="e.g. Would like more patient history visible…"
                        style={{ width: "100%", minHeight: "80px", padding: "10px 12px", border: "1px solid #c8d8e6", borderRadius: "10px", font: "400 14px 'Figtree',sans-serif", resize: "vertical", boxSizing: "border-box" }}
                    />
                </div>

                <div>
                    <div style={{ font: "500 13px 'Figtree',sans-serif", marginBottom: "8px" }}>
                        Would you recommend Rehab360 to a colleague?
                    </div>
                    <div style={{ display: "flex", gap: "10px" }}>
                        {([true, false] as const).map(v => (
                            <button
                                key={String(v)}
                                type="button"
                                onClick={() => setWouldRecommend(v)}
                                style={{
                                    padding: "8px 20px",
                                    borderRadius: "8px",
                                    border: `2px solid ${wouldRecommend === v ? "#0f6b4a" : "#c8d8e6"}`,
                                    background: wouldRecommend === v ? "#e8f5ef" : "#fff",
                                    color: wouldRecommend === v ? "#0f6b4a" : "#022449",
                                    font: "500 14px 'Figtree',sans-serif",
                                    cursor: "pointer",
                                }}
                            >
                                {v ? "Yes" : "No"}
                            </button>
                        ))}
                    </div>
                </div>

                {error && (
                    <div style={{ padding: "10px 14px", background: "#fef2f2", borderRadius: "8px", color: "#b91c1c", font: "500 14px 'Figtree',sans-serif" }}>
                        {error}
                    </div>
                )}

                <div style={{ display: "flex", gap: "10px" }}>
                    <button
                        type="button"
                        onClick={() => void submit()}
                        disabled={submitting}
                        className="btn"
                        style={{ flex: 1 }}
                    >
                        {submitting ? "Submitting…" : "Submit feedback"}
                    </button>
                    <button
                        type="button"
                        onClick={() => router.push("/pro")}
                        className="btn btn2"
                        style={{ flex: 1 }}
                    >
                        Skip
                    </button>
                </div>
            </div>
        </div>
    );
}
