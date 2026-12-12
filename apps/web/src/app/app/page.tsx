import Link from "next/link";
import { requireSession } from "@/lib/session";
import { apiFetch } from "@/lib/api";
import { JOIN_WINDOW_MIN, sessionJoinState } from "@physio/shared";
import AutoRefresh from "@/components/auto-refresh";
import { ProfileCompleteNudge } from "@/components/profile-complete-nudge";

type Appointment = {
    id: string;
    startsAt: string;
    endsAt?: string;
    status: string;
    physio: { user: { name: string } };
};

type TodaySummary = { doneToday: number; total: number; streak: number };

type Specialist = {
    physio: {
        userId: string;
        user: { name: string };
        discipline: string;
        photoUrl: string | null;
        sessionTypes: string[];
    };
    lastVisit: string;
    activePackage: { id: string; remaining: number; size: number; expiresAt: string } | null;
    nextAvailableSlot: string | null;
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

const NAV = "#022449";
const GREEN = "#1b7d0e";
const MUTED = "#4f6478";
const BORDER = "#d9e3ec";

export default async function PatientDashboard() {
    const user = await requireSession(["PATIENT"]);

    let nextAppointment: Appointment | null = null;
    let today: TodaySummary = { doneToday: 0, total: 0, streak: 0 };
    let specialists: Specialist[] = [];

    try {
        const [appointments, todayData, specialistsData] = await Promise.allSettled([
            apiFetch<Appointment[]>("/booking/appointments"),
            apiFetch<TodaySummary>("/programs/today"),
            apiFetch<Specialist[]>("/booking/my-specialists"),
        ]);

        if (appointments.status === "fulfilled") {
            // The session happening now (e.g. an express booking) or the next one to come.
            nextAppointment = appointments.value
                .filter((a) => sessionJoinState(a).live)
                .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0] ?? null;
        }
        if (todayData.status === "fulfilled") {
            today = todayData.value ?? today;
        }
        if (specialistsData.status === "fulfilled") {
            specialists = specialistsData.value ?? [];
        }
    } catch { }

    const firstName = user.name.split(" ")[0];
    const hour = new Date().getHours();
    const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
    const pct = today.total > 0 ? Math.round((today.doneToday / today.total) * 100) : 0;

    return (
        <div style={{ padding: "16px", fontFamily: "'Figtree', system-ui, sans-serif", color: NAV, display: "flex", flexDirection: "column", gap: 14 }}>
            <AutoRefresh seconds={30} />
            {/* Header */}
            <div>
                <div style={{ font: "500 14px 'Figtree', sans-serif", color: MUTED }}>{greeting}</div>
                <h1 style={{ font: "700 26px 'Figtree', sans-serif", margin: 0 }}>Your day</h1>
            </div>

            {/* Profile incomplete nudge — client-rendered so it always reflects current data */}
            <ProfileCompleteNudge />

            {/* My Specialists */}
            {specialists.length > 0 && (
                <div>
                    <div style={{ font: "700 17px 'Figtree', sans-serif", marginBottom: 10 }}>My specialist{specialists.length > 1 ? "s" : ""}</div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                        {specialists.map((s) => (
                            <div key={s.physio.userId} style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 16, padding: 16 }}>
                                <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 12 }}>
                                    <div style={{ width: 48, height: 48, borderRadius: "50%", background: "#cfe3ee", flexShrink: 0, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", font: "700 18px 'Figtree',sans-serif", color: "#07506b" }}>
                                        {s.physio.photoUrl
                                            ? <img src={s.physio.photoUrl} alt={s.physio.user.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                                            : s.physio.user.name.charAt(0).toUpperCase()}
                                    </div>
                                    <div>
                                        <div style={{ font: "700 15px 'Figtree',sans-serif" }}>{s.physio.user.name}</div>
                                        <div style={{ font: "400 13px 'Figtree',sans-serif", color: MUTED }}>
                                            {DISCIPLINE_LABELS[s.physio.discipline] ?? s.physio.discipline}
                                        </div>
                                    </div>
                                </div>

                                {s.activePackage && (
                                    <div style={{ background: "#f0f8f0", borderRadius: 10, padding: "8px 12px", marginBottom: 10, font: "500 13px 'Figtree',sans-serif", color: "#1b7d0e" }}>
                                        Package: {s.activePackage.remaining} of {s.activePackage.size} sessions remaining
                                        {" · "}expires {new Date(s.activePackage.expiresAt).toLocaleDateString("en-NG", { day: "numeric", month: "short" })}
                                    </div>
                                )}

                                {s.nextAvailableSlot && (
                                    <div style={{ font: "400 13px 'Figtree',sans-serif", color: MUTED, marginBottom: 10 }}>
                                        Next available: {new Date(s.nextAvailableSlot).toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                                    </div>
                                )}

                                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                                    <Link
                                        href={`/app/book/${s.physio.userId}/followup`}
                                        style={{ flex: 1, minWidth: 120, display: "flex", alignItems: "center", justifyContent: "center", minHeight: 40, borderRadius: 10, background: NAV, color: "#fff", font: "600 14px 'Figtree',sans-serif", textDecoration: "none" }}
                                    >
                                        Book follow-up
                                    </Link>
                                    <Link
                                        href={`/app/book/express/${s.physio.userId}`}
                                        style={{ flex: 1, minWidth: 120, display: "flex", alignItems: "center", justifyContent: "center", minHeight: 40, borderRadius: 10, background: "#0d6e8a", color: "#fff", font: "600 14px 'Figtree',sans-serif", textDecoration: "none" }}
                                    >
                                        Express session
                                    </Link>
                                    <Link
                                        href={`/app/packages/buy/${s.physio.userId}`}
                                        style={{ flex: 1, minWidth: 120, display: "flex", alignItems: "center", justifyContent: "center", minHeight: 40, borderRadius: 10, background: "#fff", border: `1px solid ${BORDER}`, color: NAV, font: "600 14px 'Figtree',sans-serif", textDecoration: "none" }}
                                    >
                                        View packages
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* New problem intake nudge — only once a specialist relationship exists */}
            {specialists.length > 0 && (
                <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 16, padding: 16 }}>
                    <p style={{ font: "600 15px 'Figtree',sans-serif", margin: 0 }}>New problem?</p>
                    <p style={{ font: "400 14px 'Figtree',sans-serif", color: MUTED, margin: "4px 0 12px" }}>
                        Start a new intake to tell us about it. Afterwards you can book with your current specialist or choose a new one.
                    </p>
                    <Link href="/app/intake/complaint" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 46, borderRadius: 10, background: GREEN, color: "#fff", font: "600 15px 'Figtree',sans-serif", textDecoration: "none" }}>
                        Start new intake
                    </Link>
                </div>
            )}

            {/* Next session card — always shown when there is one; "no upcoming" only shown to new patients without a specialist yet */}
            {nextAppointment ? (
                <div style={{ background: "#f1faee", border: "1px solid #9bd48a", borderRadius: 16, padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
                    <div style={{ font: "600 13px 'Figtree', sans-serif", color: "#0f5a08" }}>Your next session</div>
                    <div style={{ font: "700 18px 'Figtree', sans-serif", color: NAV }}>
                        {new Date(nextAppointment.startsAt).toLocaleString("en-NG", {
                            weekday: "long",
                            hour: "2-digit",
                            minute: "2-digit",
                            timeZone: "Africa/Lagos",
                        })}
                    </div>
                    <div style={{ font: "400 14px 'Figtree', sans-serif", color: MUTED }}>
                        with {nextAppointment.physio.user.name}
                    </div>
                    {sessionJoinState(nextAppointment).joinable ? (
                        <Link
                            href={`/app/session/${nextAppointment.id}`}
                            style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 48, borderRadius: 10, background: GREEN, color: "#fff", font: "600 15px 'Figtree', sans-serif", textDecoration: "none" }}
                        >
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                                <path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/>
                                <rect x="2" y="6" width="14" height="12" rx="2"/>
                            </svg>
                            Join session
                        </Link>
                    ) : (
                        <div style={{ font: "500 14px 'Figtree', sans-serif", color: MUTED }}>
                            You can join {JOIN_WINDOW_MIN} minutes before it starts.
                        </div>
                    )}
                </div>
            ) : null}

            {/* Today's tasks */}
            {today.total > 0 && (
                <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 16, padding: 16 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <h2 style={{ font: "700 17px 'Figtree', sans-serif", margin: 0 }}>Today&apos;s tasks</h2>
                        <span style={{ display: "inline-block", padding: "4px 10px", borderRadius: 99, font: "600 12px 'Figtree', sans-serif", background: "#e3f1f6", color: "#07506b" }}>
                            {today.doneToday} of {today.total} done
                        </span>
                    </div>
                    <div style={{ height: 8, borderRadius: 99, background: "#d9e3ec", marginTop: 12 }}>
                        <div style={{ width: `${pct}%`, height: 8, borderRadius: 99, background: GREEN }} />
                    </div>
                    <Link href="/app/plan" style={{ display: "block", marginTop: 12, font: "600 14px 'Figtree', sans-serif", color: GREEN }}>
                        Open exercises
                    </Link>
                </div>
            )}

            {today.total === 0 && (
                <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 16, padding: 16 }}>
                    <p style={{ font: "600 15px 'Figtree', sans-serif", margin: 0 }}>My plan</p>
                    <p style={{ font: "400 14px 'Figtree', sans-serif", color: MUTED, margin: "4px 0 12px" }}>
                        View your exercise programme assigned by your professional.
                    </p>
                    <Link href="/app/plan" style={{ font: "600 14px 'Figtree', sans-serif", color: GREEN }}>
                        Open plan
                    </Link>
                </div>
            )}

            {/* Streak */}
            {today.streak > 0 && (
                <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 16, padding: 16 }}>
                    <div style={{ font: "500 13px 'Figtree', sans-serif", color: MUTED }}>Streak</div>
                    <div style={{ font: "700 22px 'Figtree', sans-serif", marginTop: 2 }}>
                        {today.streak} day{today.streak === 1 ? "" : "s"} in a row
                    </div>
                </div>
            )}

            {/* Find a specialist — two cards, stacked on mobile, side-by-side on desktop */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
                {/* First intake: only before the patient has a specialist. Afterwards the
                    "New problem?" card above starts a new intake instead. */}
                {specialists.length === 0 && (
                    <div style={{ flex: "1 1 280px", background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 16, padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
                        <div style={{ font: "700 17px 'Figtree', sans-serif", color: NAV }}>What is causing your pain or problem?</div>
                        <div style={{ font: "400 14px 'Figtree', sans-serif", color: MUTED, lineHeight: 1.4 }}>
                            Start your intake: answer a few short questions about what you are feeling. It only takes a few minutes,
                            helps us understand your problem, and matches you to the right specialist.
                        </div>
                        <Link href="/app/intake/complaint" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 48, borderRadius: 10, background: GREEN, color: "#fff", font: "600 15px 'Figtree', sans-serif", textDecoration: "none" }}>
                            Start my intake
                        </Link>
                    </div>
                )}
                <div style={{ flex: "1 1 280px", background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 16, padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
                    <div style={{ font: "700 17px 'Figtree', sans-serif", color: NAV }}>Browse everyone</div>
                    <div style={{ font: "400 14px 'Figtree', sans-serif", color: MUTED, lineHeight: 1.4 }}>
                        Filter by discipline, language and availability.
                    </div>
                    <Link href="/app/physios" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 48, borderRadius: 10, background: "#fff", border: `1px solid ${BORDER}`, color: NAV, font: "600 15px 'Figtree', sans-serif", textDecoration: "none" }}>
                        Browse specialists
                    </Link>
                </div>
            </div>
        </div>
    );
}
