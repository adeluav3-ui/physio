"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { koboLabel, useBookingQuote } from "@/lib/booking-quote";

const DISCIPLINE_LABELS: Record<string, string> = {
    PHYSIOTHERAPY: "Physiotherapist",
    OCCUPATIONAL_THERAPY: "Occupational therapist",
    SPEECH_LANGUAGE_PATHOLOGY: "Speech therapist",
    PROSTHETICS_ORTHOTICS: "Prosthetist / orthotist",
    AUDIOLOGY: "Audiologist",
    CHIROPRACTIC: "Chiropractor",
    DIETETICS: "Dietitian",
    PSYCHOLOGY: "Psychologist",
    SPORTS_MEDICINE: "Sports medicine",
    MASSAGE_THERAPY: "Massage therapist",
};

type SessionMode = "VIDEO" | "AUDIO" | "CHAT";

const MODE_OPTIONS: { value: SessionMode; label: string; icon: string; desc: string }[] = [
    { value: "VIDEO", label: "Video call", icon: "📹", desc: "See and hear your physio" },
    { value: "AUDIO", label: "Audio call", icon: "🎙️", desc: "Voice only, no camera" },
    { value: "CHAT", label: "Chat", icon: "💬", desc: "Text-based session" },
];

type Pro = {
    userId: string;
    user: { name: string };
    discipline: string;
    photoUrl: string | null;
};

export default function ExpressBookPage() {
    const params = useParams<{ physioId: string }>();
    const router = useRouter();

    const [pro, setPro] = useState<Pro | null>(null);
    const [mode, setMode] = useState<SessionMode>("VIDEO");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    // Express books a first consultation; the quote carries the live (pilot or standard) rates.
    const { quote, failed: quoteFailed } = useBookingQuote("ASSESSMENT");

    useEffect(() => {
        fetch(`/api/proxy/physios/${params.physioId}`)
            .then(r => r.ok ? r.json() : null)
            .then(setPro)
            .catch(() => {});
    }, [params.physioId]);

    async function pay() {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch("/api/proxy/booking/express", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ physioId: params.physioId, mode }),
            });
            const body = await res.json() as { appointmentId?: string; authorizationUrl?: string | null; message?: string; code?: string };
            if (!res.ok) {
                const msg = body.code === "PROFILE_INCOMPLETE"
                    ? "Please complete your patient profile before booking."
                    : (body.message ?? "Something went wrong. Please try again.");
                setError(msg);
                return;
            }
            if (body.authorizationUrl) {
                window.location.href = body.authorizationUrl;
            } else {
                router.replace(`/app/appointments/${body.appointmentId}`);
            }
        } catch {
            setError("Something went wrong. Please try again.");
        } finally {
            setLoading(false);
        }
    }

    const selectedMode = MODE_OPTIONS.find(m => m.value === mode)!;

    return (
        <div style={{ maxWidth: 480, margin: "0 auto", padding: "32px 20px", fontFamily: "'Figtree',system-ui,sans-serif", color: "#022449" }}>
            <Link href="/app/physios" style={{ font: "500 14px 'Figtree',sans-serif", color: "#4f6478", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 24 }}>
                ← Back
            </Link>

            <h1 style={{ font: "700 24px 'Figtree',sans-serif", margin: "0 0 6px" }}>Express session</h1>
            <p style={{ font: "400 14px 'Figtree',sans-serif", color: "#4f6478", margin: "0 0 24px" }}>
                Pay now and join immediately — no scheduling needed.
            </p>

            {/* Pro info */}
            <div style={{ background: "#fff", border: "1px solid #dce7f0", borderRadius: 14, padding: "16px 20px", marginBottom: 20, display: "flex", alignItems: "center", gap: 14 }}>
                <div style={{ width: 52, height: 52, borderRadius: "50%", background: "#cfe3ee", flexShrink: 0 }} />
                <div>
                    <div style={{ font: "700 16px 'Figtree',sans-serif" }}>{pro?.user.name ?? "Loading…"}</div>
                    <div style={{ font: "400 13px 'Figtree',sans-serif", color: "#4f6478", marginTop: 2 }}>
                        {pro ? (DISCIPLINE_LABELS[pro.discipline] ?? pro.discipline) : ""}
                    </div>
                </div>
            </div>

            {/* Mode picker */}
            <div style={{ background: "#fff", border: "1px solid #dce7f0", borderRadius: 14, padding: "16px 20px", marginBottom: 20 }}>
                <div style={{ font: "600 13px 'Figtree',sans-serif", color: "#4f6478", marginBottom: 12 }}>SESSION TYPE</div>
                <div style={{ display: "flex", gap: 10 }}>
                    {MODE_OPTIONS.map(opt => (
                        <button
                            key={opt.value}
                            onClick={() => setMode(opt.value)}
                            style={{
                                flex: 1,
                                padding: "10px 8px",
                                borderRadius: 10,
                                border: mode === opt.value ? "2px solid #1b7d0e" : "1.5px solid #dce7f0",
                                background: mode === opt.value ? "#f0faf0" : "#fff",
                                cursor: "pointer",
                                textAlign: "center",
                            }}
                        >
                            <div style={{ fontSize: 20, marginBottom: 4 }}>{opt.icon}</div>
                            <div style={{ font: `${mode === opt.value ? "600" : "400"} 13px 'Figtree',sans-serif`, color: mode === opt.value ? "#1b7d0e" : "#022449" }}>
                                {opt.label}
                            </div>
                            <div style={{ font: "400 11px 'Figtree',sans-serif", color: "#7a8fa6", marginTop: 2 }}>
                                {opt.desc}
                            </div>
                        </button>
                    ))}
                </div>
            </div>

            {/* Session details */}
            <div style={{ background: "#fff", border: "1px solid #dce7f0", borderRadius: 14, padding: "16px 20px", marginBottom: 20 }}>
                <div style={{ font: "600 13px 'Figtree',sans-serif", color: "#4f6478", marginBottom: 12 }}>SESSION DETAILS</div>
                <div style={{ display: "flex", justifyContent: "space-between", font: "400 14px 'Figtree',sans-serif", marginBottom: 8 }}>
                    <span>Type</span><span style={{ font: "500 14px 'Figtree',sans-serif" }}>{selectedMode.icon} {selectedMode.label} · starts immediately</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", font: "400 14px 'Figtree',sans-serif", marginBottom: 8 }}>
                    <span>Duration</span><span style={{ font: "500 14px 'Figtree',sans-serif" }}>Up to 30 minutes</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", font: "400 14px 'Figtree',sans-serif", marginBottom: 8 }}>
                    <span>Consultation fee</span><span style={{ font: "500 14px 'Figtree',sans-serif" }}>{koboLabel(quote?.baseKobo)}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", font: "400 14px 'Figtree',sans-serif", paddingBottom: 12, marginBottom: 12, borderBottom: "1px solid #edf2f7" }}>
                    <span>Service fee</span><span style={{ font: "500 14px 'Figtree',sans-serif" }}>{koboLabel(quote?.serviceFeeKobo)}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", font: "700 16px 'Figtree',sans-serif" }}>
                    <span>Total</span><span>{koboLabel(quote?.totalKobo)}</span>
                </div>
            </div>

            {quoteFailed && !error && (
                <div role="alert" style={{ padding: "10px 14px", background: "#fee2e2", borderRadius: 10, font: "400 13px 'Figtree',sans-serif", color: "#7f1d1d", marginBottom: 16 }}>
                    We could not load the price. Refresh the page to try again.
                </div>
            )}
            {error && (
                <div style={{ padding: "10px 14px", background: "#fee2e2", borderRadius: 10, font: "400 13px 'Figtree',sans-serif", color: "#7f1d1d", marginBottom: 16 }}>
                    {error}
                </div>
            )}

            <button
                onClick={pay}
                disabled={loading || !pro || !quote}
                style={{
                    width: "100%", padding: "14px 0", borderRadius: 12, border: "none",
                    background: loading || !pro || !quote ? "#9db8a0" : "#1b7d0e",
                    color: "#fff", font: "600 16px 'Figtree',sans-serif",
                    cursor: loading || !pro || !quote ? "not-allowed" : "pointer",
                }}
            >
                {loading ? "Processing…" : quote ? `Pay ${koboLabel(quote.totalKobo)} & Join` : "Pay & Join"}
            </button>

            <p style={{ font: "400 12px 'Figtree',sans-serif", color: "#7a8fa6", textAlign: "center", marginTop: 14 }}>
                You have 15 minutes to join after payment. The professional will be notified.
            </p>
        </div>
    );
}
