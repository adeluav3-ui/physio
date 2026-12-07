"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";

// Platform-fixed prices (from policy.ts)
const FIRST_CONSULT_NAIRA = 10_000;
const SERVICE_FEE_BPS = 500; // 5%, capped ₦500
const SERVICE_FEE_CAP_NAIRA = 500;

function calcServiceFee(priceNaira: number) {
    return Math.min(Math.round((priceNaira * SERVICE_FEE_BPS) / 10_000), SERVICE_FEE_CAP_NAIRA);
}

type Slot = { startsAt: string; durationMinutes: number; mode: "VIDEO" | "HOME" | "CHAT" | "AUDIO" | "ANY" };
type TriageLevel = "GREEN" | "FLAG" | "IN_PERSON_REQUIRED";
type LatestIntake = { id: string; triage: { level: TriageLevel } | null } | null;
type Pro = {
    userId: string;
    user: { name: string };
    rateKobo: number;
    discipline: string;
    photoUrl: string | null;
    licenceStatus: string;
};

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

function userFriendlyError(code: string | undefined): string {
    switch (code) {
        case "INTAKE_REQUIRED": return "You need to complete a health intake before booking.";
        case "PROFILE_INCOMPLETE": return "Please complete your patient profile before booking.";
        case "SLOT_CONFLICT": return "That slot was just taken. Please pick another time.";
        default: return "Something went wrong. Please try again.";
    }
}

function fmt(iso: string, opts: Intl.DateTimeFormatOptions) {
    return new Date(iso).toLocaleDateString("en-NG", opts);
}

const NAV = "#022449";
const MUTED = "#4f6478";
const BORDER = "#d9e3ec";
const GREEN = "#1b7d0e";
const BG = "#f4f8fb";

const MODE_LABELS: Record<"VIDEO" | "AUDIO" | "CHAT", string> = {
    VIDEO: "Video call",
    AUDIO: "Audio call",
    CHAT: "Chat",
};

function ProCard({ pro }: { pro: Pro | null }) {
    return (
        <div className="card" style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <div style={{ width: 48, height: 48, borderRadius: "50%", background: "#cfe3ee", flexShrink: 0, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", font: "700 18px 'Figtree',sans-serif", color: "#07506b" }}>
                {pro?.photoUrl
                    ? <img src={pro.photoUrl} alt={pro.user.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    : (pro?.user.name?.charAt(0).toUpperCase() ?? "?")}
            </div>
            <div>
                <div style={{ font: "700 15px 'Figtree',sans-serif", color: NAV }}>{pro?.user.name ?? "Loading…"}</div>
                <div style={{ font: "400 13px 'Figtree',sans-serif", color: MUTED }}>
                    {pro ? `${DISCIPLINE_LABELS[pro.discipline] ?? pro.discipline} · MRTB verified` : ""}
                </div>
            </div>
        </div>
    );
}

export default function BookPage() {
    const router = useRouter();
    const params = useParams<{ physioId: string }>();
    const [slots, setSlots] = useState<Slot[]>([]);
    const [pro, setPro] = useState<Pro | null>(null);
    const [intake, setIntake] = useState<LatestIntake | undefined>(undefined);
    const [sessionType, setSessionType] = useState<"VIDEO" | "CHAT" | "AUDIO">("VIDEO");
    const [selectedDay, setSelectedDay] = useState<string | null>(null);
    const [selectedTime, setSelectedTime] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [step, setStep] = useState<1 | 2 | 3>(1);

    useEffect(() => {
        Promise.all([
            fetch(`/api/proxy/booking/slots/${params.physioId}`).then(r => r.json()),
            fetch("/api/proxy/triage/latest").then(r => r.ok ? r.json() : null),
            fetch(`/api/proxy/physios/${params.physioId}`).then(r => r.ok ? r.json() : null),
        ])
            .then(([slotsData, intakeData, proData]) => {
                const all: Slot[] = slotsData ?? [];
                setSlots(all);
                setIntake(intakeData);
                setPro(proData);
                if (all.length > 0) {
                    const firstDay = new Date(all[0]!.startsAt).toISOString().slice(0, 10);
                    setSelectedDay(firstDay);
                    const firstMode = all[0]!.mode;
                    if (firstMode !== "ANY" && firstMode !== "HOME") setSessionType(firstMode);
                }
            })
            .catch(e => setError((e as Error).message));
    }, [params.physioId]);

    useEffect(() => {
        if (intake === null) router.replace("/app/intake/complaint");
    }, [intake, router]);

    /* Group slots by day, filtered by session type (ANY slots appear under all mode tabs) */
    const filtered = slots.filter(s => s.mode === sessionType || s.mode === "ANY");
    const byDay = filtered.reduce<Record<string, Slot[]>>((acc, s) => {
        const day = new Date(s.startsAt).toISOString().slice(0, 10);
        if (!acc[day]) acc[day] = [];
        acc[day].push(s);
        return acc;
    }, {});
    const days = Object.keys(byDay).sort().slice(0, 7);
    const timesForDay = selectedDay ? (byDay[selectedDay] ?? []) : [];
    const selectedSlot = timesForDay.find(s => s.startsAt === selectedTime) ?? null;

    const availableModes = Array.from(new Set(
        slots.flatMap(s => s.mode === "ANY" ? ["VIDEO", "AUDIO", "CHAT"] : s.mode !== "HOME" ? [s.mode] : [])
    )) as ("VIDEO" | "AUDIO" | "CHAT")[];

    // This page always books an ASSESSMENT (first consult) → ₦10,000
    const fee = FIRST_CONSULT_NAIRA;
    const serviceFee = calcServiceFee(fee);
    const total = fee + serviceFee;

    async function onPay() {
        if (!selectedTime || !intake) return;
        setLoading(true);
        setError(null);
        try {
            const res = await fetch("/api/proxy/booking", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    physioId: params.physioId,
                    intakeId: intake.id,
                    type: "ASSESSMENT",
                    mode: sessionType,
                    startsAt: selectedTime,
                    durationMinutes: selectedSlot?.durationMinutes ?? 30,
                }),
            });
            if (!res.ok) {
                const body = await res.json().catch(() => ({}));
                const code: string | undefined = body.code;
                if (code === "INTAKE_REQUIRED") { router.push("/app/intake/complaint"); return; }
                throw new Error(userFriendlyError(code));
            }
            const { authorizationUrl, appointmentId } = await res.json();
            if (authorizationUrl) {
                window.location.href = authorizationUrl;
            } else {
                router.replace(`/app/appointments/${appointmentId}`);
            }
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setLoading(false);
        }
    }

    function handleModeChange(mode: "VIDEO" | "AUDIO" | "CHAT") {
        setSessionType(mode);
        // If the selected slot is mode-specific and incompatible, go back to step 1 to re-pick
        if (selectedTime) {
            const selectedSlotObj = slots.find(s => s.startsAt === selectedTime);
            if (selectedSlotObj && selectedSlotObj.mode !== "ANY" && selectedSlotObj.mode !== mode) {
                setSelectedTime(null);
                setSelectedDay(null);
                setStep(1);
            }
        }
    }

    /* IN_PERSON_REQUIRED gate */
    if (intake?.triage?.level === "IN_PERSON_REQUIRED") {
        return (
            <div style={{ maxWidth: 480, margin: "0 auto", padding: "28px 20px", fontFamily: "'Figtree',system-ui,sans-serif", minHeight: "100dvh", display: "flex", flexDirection: "column", gap: 14, background: BG, color: NAV }}>
                <div className="card" style={{ background: "#fde8e8", borderColor: "#f3b4b4" }}>
                    <div style={{ font: "700 17px 'Figtree',sans-serif", color: "#8f1d1d" }}>Urgent care recommended</div>
                    <p style={{ font: "400 15px/1.5 'Figtree',sans-serif", color: "#8f1d1d", marginTop: 8 }}>
                        Your symptoms need urgent in-person evaluation. Online booking is not available.
                        Please visit your nearest A&amp;E or call your GP immediately.
                    </p>
                    <p style={{ font: "500 14px 'Figtree',sans-serif", color: "#8f1d1d", marginTop: 6 }}>
                        Emergency? Call <strong>112</strong> now.
                    </p>
                </div>
                <button type="button" className="btn btn2" onClick={() => router.back()}>Go back</button>
            </div>
        );
    }

    if (intake === undefined) {
        return (
            <div style={{ maxWidth: 480, margin: "0 auto", fontFamily: "'Figtree',system-ui,sans-serif", minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", background: BG }}>
                <div style={{ font: "400 15px 'Figtree',sans-serif", color: MUTED }}>Loading…</div>
            </div>
        );
    }

    const stepLabels = ["Time", "Mode", "Review"];

    return (
        <div style={{ maxWidth: 480, margin: "0 auto", fontFamily: "'Figtree',system-ui,sans-serif", color: NAV, background: BG, minHeight: "100dvh", display: "flex", flexDirection: "column" }}>

            {/* Sticky header: back + 3-segment progress bar */}
            <div style={{ position: "sticky", top: 0, zIndex: 10, background: BG, padding: "12px 16px 14px", borderBottom: `1px solid ${BORDER}` }}>
                <div style={{ display: "flex", alignItems: "center", marginBottom: 12 }}>
                    <button type="button"
                        onClick={() => step > 1 ? setStep((step - 1) as 1 | 2 | 3) : router.back()}
                        style={{ background: "none", border: "none", padding: 0, cursor: "pointer", display: "flex", alignItems: "center", gap: 4, font: "500 14px 'Figtree',sans-serif", color: MUTED, fontFamily: "inherit" }}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="m15 18-6-6 6-6" />
                        </svg>
                        {step > 1 ? "Back" : "Cancel"}
                    </button>
                    <span style={{ flex: 1 }} />
                    <span style={{ font: "400 13px 'Figtree',sans-serif", color: MUTED }}>{stepLabels[step - 1]}</span>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                    {stepLabels.map((_, i) => (
                        <div key={i} style={{ flex: 1, height: 4, borderRadius: 99, background: i + 1 <= step ? NAV : BORDER }} />
                    ))}
                </div>
            </div>

            {/* Scrollable content area */}
            <div style={{ flex: 1, padding: "20px 16px 20px" }}>

                {/* ── Step 1: Pick a time ── */}
                {step === 1 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                        <h1 style={{ font: "700 24px 'Figtree',sans-serif", margin: 0 }}>Pick a time</h1>

                        <ProCard pro={pro} />

                        {intake?.triage?.level === "FLAG" && (
                            <div className="card" style={{ background: "#fdf1d8", borderColor: "#ecd49b", color: "#5f3f00", font: "400 14px/1.5 'Figtree',sans-serif" }}>
                                Your health assessment flagged some concerns. Your specialist will discuss options after booking.
                            </div>
                        )}

                        {days.length > 0 ? (
                            <>
                                {/* Horizontal day strip */}
                                <div>
                                    <div style={{ font: "600 12px 'Figtree',sans-serif", color: MUTED, marginBottom: 10, textTransform: "uppercase", letterSpacing: "0.06em" }}>Choose a day</div>
                                    <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4, scrollbarWidth: "none" }}>
                                        {days.map(day => {
                                            const d = new Date(day + "T12:00:00");
                                            const isOn = selectedDay === day;
                                            return (
                                                <button key={day} type="button"
                                                    onClick={() => { setSelectedDay(day); setSelectedTime(null); }}
                                                    style={{
                                                        flexShrink: 0, minWidth: 56, padding: "10px 10px",
                                                        borderRadius: 12, border: `1.5px solid ${isOn ? NAV : BORDER}`,
                                                        background: isOn ? NAV : "#fff",
                                                        display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
                                                        cursor: "pointer", fontFamily: "inherit",
                                                    }}>
                                                    <span style={{ font: "400 11px 'Figtree',sans-serif", color: isOn ? "rgba(255,255,255,0.65)" : MUTED }}>
                                                        {d.toLocaleDateString("en-NG", { weekday: "short" })}
                                                    </span>
                                                    <span style={{ font: "700 17px 'Figtree',sans-serif", color: isOn ? "#fff" : NAV }}>
                                                        {d.toLocaleDateString("en-NG", { day: "numeric" })}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* 3-up time grid */}
                                {timesForDay.length > 0 && (
                                    <div>
                                        <div style={{ font: "600 12px 'Figtree',sans-serif", color: MUTED, marginBottom: 10, textTransform: "uppercase", letterSpacing: "0.06em" }}>Choose a time</div>
                                        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
                                            {timesForDay.map(s => {
                                                const isOn = selectedTime === s.startsAt;
                                                return (
                                                    <button key={s.startsAt} type="button"
                                                        onClick={() => setSelectedTime(s.startsAt)}
                                                        style={{
                                                            minHeight: 44, borderRadius: 10,
                                                            border: `1.5px solid ${isOn ? NAV : BORDER}`,
                                                            background: isOn ? NAV : "#fff",
                                                            color: isOn ? "#fff" : NAV,
                                                            font: "600 14px 'Figtree',sans-serif",
                                                            cursor: "pointer", fontFamily: "inherit",
                                                        }}>
                                                        {new Date(s.startsAt).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" })}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}

                                {selectedDay && timesForDay.length === 0 && (
                                    <div style={{ font: "400 14px 'Figtree',sans-serif", color: MUTED, padding: "16px 0", textAlign: "center" }}>
                                        No available times on this day.
                                    </div>
                                )}
                            </>
                        ) : (
                            <div className="card" style={{ color: MUTED, font: "400 15px 'Figtree',sans-serif" }}>
                                No available slots in the next 14 days.
                            </div>
                        )}
                    </div>
                )}

                {/* ── Step 2: Mode ── */}
                {step === 2 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                        <div>
                            <h1 style={{ font: "700 24px 'Figtree',sans-serif", margin: "0 0 4px" }}>Session mode</h1>
                            <p style={{ font: "400 15px 'Figtree',sans-serif", color: MUTED, margin: 0 }}>
                                How would you like to attend your session?
                            </p>
                        </div>

                        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                            {(["VIDEO", "AUDIO", "CHAT"] as const).map(mode => {
                                const available = availableModes.length === 0 || availableModes.includes(mode);
                                const isOn = sessionType === mode;
                                const descs = {
                                    VIDEO: "Pilot: free for first 10 sessions",
                                    AUDIO: "Included",
                                    CHAT: "Included",
                                };
                                const icons = {
                                    VIDEO: (
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                            <path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5" />
                                            <rect x="2" y="6" width="14" height="12" rx="2" />
                                        </svg>
                                    ),
                                    AUDIO: (
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.63 3.47 2 2 0 0 1 3.6 1.27h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L7.91 9a16 16 0 0 0 6 6l1.06-1.06a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                                        </svg>
                                    ),
                                    CHAT: (
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                                        </svg>
                                    ),
                                };
                                return (
                                    <button key={mode} type="button" disabled={!available}
                                        onClick={() => available && handleModeChange(mode)}
                                        style={{
                                            display: "flex", alignItems: "center", gap: 14,
                                            padding: "14px 16px", width: "100%",
                                            borderRadius: 14,
                                            border: `1.5px solid ${isOn ? NAV : BORDER}`,
                                            background: isOn ? "#eef2f8" : "#fff",
                                            cursor: available ? "pointer" : "default",
                                            opacity: available ? 1 : 0.4,
                                            textAlign: "left", fontFamily: "inherit",
                                        }}>
                                        <div style={{ color: isOn ? NAV : MUTED }}>{icons[mode]}</div>
                                        <div style={{ flex: 1 }}>
                                            <div style={{ font: "600 15px 'Figtree',sans-serif", color: NAV }}>{MODE_LABELS[mode]}</div>
                                            <div style={{ font: "400 13px 'Figtree',sans-serif", color: mode === "VIDEO" ? GREEN : MUTED }}>
                                                {descs[mode]}
                                            </div>
                                        </div>
                                        {/* Radio dot */}
                                        <div style={{ width: 20, height: 20, borderRadius: "50%", border: `2px solid ${isOn ? NAV : BORDER}`, background: isOn ? NAV : "#fff", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                                            {isOn && <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#fff" }} />}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* ── Step 3: Review and pay ── */}
                {step === 3 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                        <h1 style={{ font: "700 24px 'Figtree',sans-serif", margin: 0 }}>Review booking</h1>

                        <ProCard pro={pro} />

                        {/* Session summary */}
                        <div className="card">
                            <div style={{ font: "600 13px 'Figtree',sans-serif", color: MUTED, marginBottom: 10, textTransform: "uppercase", letterSpacing: "0.05em" }}>Session details</div>
                            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                                <span style={{ font: "400 14px 'Figtree',sans-serif", color: MUTED }}>Date &amp; time</span>
                                <span style={{ font: "600 14px 'Figtree',sans-serif" }}>
                                    {selectedTime
                                        ? fmt(selectedTime, { weekday: "short", day: "numeric", month: "short" }) + " · " + new Date(selectedTime).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" })
                                        : "—"}
                                </span>
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between" }}>
                                <span style={{ font: "400 14px 'Figtree',sans-serif", color: MUTED }}>Mode</span>
                                <span style={{ font: "600 14px 'Figtree',sans-serif" }}>{MODE_LABELS[sessionType]}</span>
                            </div>
                        </div>

                        {/* Price breakdown */}
                        <div className="card">
                            <div style={{ font: "600 15px 'Figtree',sans-serif", marginBottom: 12 }}>Price breakdown</div>
                            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                                <span style={{ font: "400 14px 'Figtree',sans-serif", color: MUTED }}>First consultation</span>
                                <span style={{ font: "500 14px 'Figtree',sans-serif" }}>₦{fee.toLocaleString("en-NG")}</span>
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
                                <span style={{ font: "400 14px 'Figtree',sans-serif", color: MUTED }}>Service fee</span>
                                <span style={{ font: "500 14px 'Figtree',sans-serif" }}>₦{serviceFee.toLocaleString("en-NG")}</span>
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between", borderTop: `1px solid ${BORDER}`, paddingTop: 12 }}>
                                <span style={{ font: "700 15px 'Figtree',sans-serif" }}>Total</span>
                                <span style={{ font: "700 15px 'Figtree',sans-serif" }}>₦{total.toLocaleString("en-NG")}</span>
                            </div>
                        </div>

                        <p style={{ font: "400 13px 'Figtree',sans-serif", color: MUTED, margin: 0, lineHeight: 1.5 }}>
                            Free cancellation up to 24 hours before your session. Cancellations within 24 hours are non-refundable.
                        </p>

                        {error && (
                            <div className="card" style={{ background: "#fde8e8", borderColor: "#f3b4b4", color: "#8f1d1d", font: "400 14px 'Figtree',sans-serif" }}>
                                {error}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Sticky footer button */}
            <div style={{ position: "sticky", bottom: 0, zIndex: 10, background: BG, borderTop: `1px solid ${BORDER}`, padding: "12px 16px", paddingBottom: "calc(16px + env(safe-area-inset-bottom))" }}>
                {step < 3 ? (
                    <button type="button" className="btn"
                        style={{ width: "100%", minHeight: 48 }}
                        disabled={step === 1 && !selectedTime}
                        onClick={() => setStep((step + 1) as 2 | 3)}>
                        Continue
                    </button>
                ) : (
                    <button type="button" className="btn"
                        style={{ width: "100%", minHeight: 48 }}
                        disabled={!selectedTime || loading}
                        onClick={onPay}>
                        {loading ? "Processing…" : `Pay ₦${total.toLocaleString("en-NG")}`}
                    </button>
                )}
            </div>
        </div>
    );
}
