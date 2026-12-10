"use client";

import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";

type TriageLevel = "GREEN" | "FLAG" | "IN_PERSON_REQUIRED";
type Specialist = { physio: { userId: string; user: { name: string } } };

const NAV = "#022449";
const GREEN_BG = "#e3f4e8";
const GREEN_TEXT = "#1d5c34";
const GREEN_BTN = "#1b7d0e";
const AMBER_BG = "#fdf3dc";
const AMBER_TEXT = "#7a4f00";
const AMBER_BORDER = "#f0c56a";
const RED_BG = "#fef2f2";
const RED_TEXT = "#7f1d1d";
const RED_BORDER = "#fca5a5";
const MUTED = "#4f6478";
const BORDER = "#d9e3ec";

function CheckIcon() {
    return (
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke={GREEN_TEXT} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
        </svg>
    );
}

function HospitalIcon() {
    return (
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke={RED_TEXT} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
        </svg>
    );
}

function InfoIcon() {
    return (
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke={AMBER_TEXT} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
    );
}

export default function TriageResultPage() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const id = searchParams.get("id");

    const [level, setLevel] = useState<TriageLevel | null>(null);
    const [reasons, setReasons] = useState<string[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [specialists, setSpecialists] = useState<Specialist[]>([]);

    useEffect(() => {
        if (!id) { setError("No result found."); return; }
        Promise.all([
            fetch(`/api/proxy/triage/${id}`)
                .then(async (r) => {
                    if (!r.ok) throw new Error("Could not load result.");
                    return r.json() as Promise<{ triage: { level: TriageLevel; reasons: string[] } }>;
                }),
            fetch("/api/proxy/booking/my-specialists")
                .then((r) => r.ok ? r.json() as Promise<Specialist[]> : [])
                .catch(() => [] as Specialist[]),
        ])
            .then(([d, specs]) => {
                setLevel(d.triage.level);
                setReasons(d.triage.reasons);
                setSpecialists(specs);
            })
            .catch(() => setError("Could not load your result. Please try again."));
    }, [id]);

    if (error) {
        return (
            <div style={{ display: "flex", minHeight: "60vh", alignItems: "center", justifyContent: "center", padding: 24, fontFamily: "'Figtree',system-ui,sans-serif", color: MUTED, textAlign: "center" }}>
                {error}
            </div>
        );
    }

    if (!level) {
        return (
            <div style={{ display: "flex", minHeight: "60vh", alignItems: "center", justifyContent: "center", padding: 24, fontFamily: "'Figtree',system-ui,sans-serif", color: MUTED, textAlign: "center" }}>
                <div>
                    <div style={{ width: 40, height: 40, border: `3px solid ${BORDER}`, borderTopColor: GREEN_BTN, borderRadius: "50%", animation: "spin 0.9s linear infinite", margin: "0 auto 16px" }} />
                    Reviewing your answers…
                </div>
            </div>
        );
    }

    const existingSpecialist = specialists[0] ?? null;
    const bookUrl = existingSpecialist
        ? `/app/book/${existingSpecialist.physio.userId}/followup`
        : "/app/physios";
    const bookLabel = existingSpecialist
        ? `Book with ${existingSpecialist.physio.user.name.split(" ")[0]}`
        : "Find a specialist";

    // A patient with a specialist can keep them for this new problem or choose someone else.
    const chooseOther = existingSpecialist ? (
        <button onClick={() => router.push("/app/physios")} style={{
            display: "block", width: "100%", padding: "14px 24px", borderRadius: 12, marginTop: 10,
            border: `1.5px solid ${GREEN_BTN}`, background: "#fff", color: GREEN_BTN,
            font: "600 16px 'Figtree',sans-serif", cursor: "pointer", textAlign: "center",
        }}>
            Choose a different specialist
        </button>
    ) : null;

    const wrapper: React.CSSProperties = {
        maxWidth: 520,
        margin: "0 auto",
        padding: "32px 20px 48px",
        fontFamily: "'Figtree',system-ui,sans-serif",
        color: NAV,
    };
    const card: React.CSSProperties = {
        background: "#fff",
        border: `1px solid ${BORDER}`,
        borderRadius: 20,
        padding: "32px 28px",
        boxShadow: "0 2px 12px rgba(2,36,73,0.06)",
    };
    const primaryBtn: React.CSSProperties = {
        display: "block",
        width: "100%",
        padding: "15px 24px",
        borderRadius: 12,
        border: "none",
        background: GREEN_BTN,
        color: "#fff",
        font: "600 16px 'Figtree',sans-serif",
        cursor: "pointer",
        textAlign: "center",
        marginTop: 24,
        textDecoration: "none",
    };
    const secondaryBtn: React.CSSProperties = {
        display: "block",
        width: "100%",
        padding: "12px 24px",
        borderRadius: 12,
        border: `1px solid ${BORDER}`,
        background: "#fff",
        color: MUTED,
        font: "500 15px 'Figtree',sans-serif",
        cursor: "pointer",
        textAlign: "center",
        marginTop: 10,
        textDecoration: "none",
    };

    // ── GREEN ────────────────────────────────────────────────────────────────
    if (level === "GREEN") {
        return (
            <div style={wrapper}>
                <div style={card}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
                        <div style={{ width: 72, height: 72, borderRadius: "50%", background: GREEN_BG, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 20 }}>
                            <CheckIcon />
                        </div>
                        <h1 style={{ font: "700 24px 'Figtree',sans-serif", color: NAV, margin: 0 }}>
                            You&apos;re a great candidate for online care
                        </h1>
                        <p style={{ font: "400 15px/1.6 'Figtree',sans-serif", color: MUTED, marginTop: 10, maxWidth: 380 }}>
                            Based on your answers, your condition is well suited for an online consultation with a licensed rehabilitation specialist. No red flags were detected.
                        </p>
                    </div>

                    <div style={{ marginTop: 24, padding: "16px 18px", borderRadius: 12, background: GREEN_BG, border: `1px solid #a7d4b0` }}>
                        <div style={{ font: "600 13px 'Figtree',sans-serif", color: GREEN_TEXT, marginBottom: 6, textTransform: "uppercase" as const, letterSpacing: "0.04em" }}>What happens next</div>
                        {[
                            "Browse verified, licensed specialists and choose one that fits",
                            "Book a chat, audio or video session at a time that suits you",
                            "Your specialist will assess you and design a personalised plan",
                        ].map((step, i) => (
                            <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", marginTop: 8 }}>
                                <span style={{ width: 20, height: 20, borderRadius: "50%", background: GREEN_BTN, color: "#fff", font: "700 11px 'Figtree',sans-serif", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1 }}>{i + 1}</span>
                                <span style={{ font: "400 14px/1.5 'Figtree',sans-serif", color: GREEN_TEXT }}>{step}</span>
                            </div>
                        ))}
                    </div>

                    <button onClick={() => router.push(bookUrl)} style={primaryBtn}>{bookLabel}</button>
                    {chooseOther}
                    <button onClick={() => router.push("/app")} style={secondaryBtn}>Back to home</button>
                </div>
            </div>
        );
    }

    // ── FLAG ─────────────────────────────────────────────────────────────────
    if (level === "FLAG") {
        return (
            <div style={wrapper}>
                <div style={card}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
                        <div style={{ width: 72, height: 72, borderRadius: "50%", background: AMBER_BG, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 20 }}>
                            <InfoIcon />
                        </div>
                        <h1 style={{ font: "700 24px 'Figtree',sans-serif", color: NAV, margin: 0 }}>
                            A few things to be aware of
                        </h1>
                        <p style={{ font: "400 15px/1.6 'Figtree',sans-serif", color: MUTED, marginTop: 10, maxWidth: 380 }}>
                            You can still see a specialist online. Please mention the points below so your specialist can give you the safest possible advice.
                        </p>
                    </div>

                    {reasons.length > 0 && (
                        <div style={{ marginTop: 24, padding: "16px 18px", borderRadius: 12, background: AMBER_BG, border: `1px solid ${AMBER_BORDER}` }}>
                            <div style={{ font: "600 13px 'Figtree',sans-serif", color: AMBER_TEXT, marginBottom: 8, textTransform: "uppercase" as const, letterSpacing: "0.04em" }}>Points to discuss with your specialist</div>
                            {reasons.map((r, i) => (
                                <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start", marginTop: 6 }}>
                                    <span style={{ color: AMBER_TEXT, flexShrink: 0, marginTop: 1 }}>•</span>
                                    <span style={{ font: "400 14px/1.5 'Figtree',sans-serif", color: AMBER_TEXT }}>{r}</span>
                                </div>
                            ))}
                        </div>
                    )}

                    <div style={{ marginTop: 16, padding: "12px 16px", borderRadius: 10, background: "#f4f8fb", border: `1px solid ${BORDER}` }}>
                        <span style={{ font: "400 14px/1.5 'Figtree',sans-serif", color: MUTED }}>
                            Your specialist will review this and may refer you for in-person care if they feel it is necessary.
                        </span>
                    </div>

                    <button onClick={() => router.push(bookUrl)} style={primaryBtn}>{bookLabel}</button>
                    {chooseOther}
                    <button onClick={() => router.push("/app")} style={secondaryBtn}>Back to home</button>
                </div>
            </div>
        );
    }

    // ── IN_PERSON_REQUIRED ────────────────────────────────────────────────────
    return (
        <div style={wrapper}>
            <div style={card}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
                    <div style={{ width: 72, height: 72, borderRadius: "50%", background: RED_BG, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 20 }}>
                        <HospitalIcon />
                    </div>
                    <h1 style={{ font: "700 24px 'Figtree',sans-serif", color: NAV, margin: 0 }}>
                        An in-person visit may be more suitable
                    </h1>
                    <p style={{ font: "400 15px/1.6 'Figtree',sans-serif", color: MUTED, marginTop: 10, maxWidth: 400 }}>
                        Based on your answers, we recommend you see a healthcare professional in person as a first step.
                    </p>
                </div>

                {reasons.length > 0 && (
                    <div style={{ marginTop: 24, padding: "16px 18px", borderRadius: 12, background: RED_BG, border: `1px solid ${RED_BORDER}` }}>
                        <div style={{ font: "600 13px 'Figtree',sans-serif", color: RED_TEXT, marginBottom: 8, textTransform: "uppercase" as const, letterSpacing: "0.04em" }}>Reasons for this recommendation</div>
                        {reasons.map((r, i) => (
                            <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start", marginTop: 6 }}>
                                <span style={{ color: RED_TEXT, flexShrink: 0, marginTop: 1 }}>•</span>
                                <span style={{ font: "400 14px/1.5 'Figtree',sans-serif", color: RED_TEXT }}>{r}</span>
                            </div>
                        ))}
                    </div>
                )}

                <div style={{ marginTop: 20, padding: "16px 18px", borderRadius: 12, background: "#f0f6ff", border: "1px solid #c3d8f0" }}>
                    <div style={{ font: "600 14px 'Figtree',sans-serif", color: NAV, marginBottom: 6 }}>
                        Still want to speak with a specialist?
                    </div>
                    <p style={{ font: "400 14px/1.5 'Figtree',sans-serif", color: MUTED, margin: 0 }}>
                        You can still have an online consultation to better understand your condition, get advice on what to do next, or prepare for an in-person visit. Your specialist will let you know if they feel an in-person assessment is urgently needed.
                    </p>
                </div>

                <button onClick={() => router.push(bookUrl)} style={{ ...primaryBtn, marginTop: 20 }}>
                    {existingSpecialist ? `Continue with ${existingSpecialist.physio.user.name.split(" ")[0]}` : "Continue and book a consultation"}
                </button>
                {chooseOther}
                <button onClick={() => router.push("/app")} style={secondaryBtn}>
                    I&apos;ll seek in-person care first
                </button>
            </div>
        </div>
    );
}
