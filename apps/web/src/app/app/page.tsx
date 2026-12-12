import Link from "next/link";
import { Video, Phone, MessageSquare, House } from "lucide-react";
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
    type?: string | null;
    mode?: string | null;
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

const MODE_LABEL: Record<string, string> = {
    VIDEO: "Video", AUDIO: "Audio", CHAT: "Chat", HOME: "Home visit",
};

const TYPE_LABEL: Record<string, string> = {
    ASSESSMENT: "Assessment", FOLLOW_UP: "Follow-up", FIRST_CONSULT: "First consultation",
};

const LAGOS = "Africa/Lagos";

function lagosHour() {
    return Number(new Date().toLocaleString("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: LAGOS }));
}

function lagosDay(d: Date) {
    return d.toLocaleDateString("en-CA", { timeZone: LAGOS });
}

/** "Today · 10:00", "Tomorrow · 09:30" or "Monday 14 Dec · 10:00", in Lagos time. */
function whenLabel(iso: string) {
    const d = new Date(iso);
    const now = new Date();
    const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: LAGOS });
    const day = lagosDay(d);
    if (day === lagosDay(now)) return `Today · ${time}`;
    if (day === lagosDay(new Date(now.getTime() + 86_400_000))) return `Tomorrow · ${time}`;
    return `${d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: LAGOS })} · ${time}`;
}

function JoinIcon({ mode }: { mode?: string | null | undefined }) {
    const props = { size: 20, strokeWidth: 2, "aria-hidden": true } as const;
    if (mode === "AUDIO") return <Phone {...props} />;
    if (mode === "CHAT") return <MessageSquare {...props} />;
    if (mode === "HOME") return <House {...props} />;
    return <Video {...props} />;
}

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
    const hour = lagosHour();
    const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
    const pct = today.total > 0 ? Math.round((today.doneToday / today.total) * 100) : 0;
    const hasSpecialist = specialists.length > 0;

    let nextMeta = "";
    if (nextAppointment) {
        const parts: string[] = [];
        if (nextAppointment.type) parts.push(TYPE_LABEL[nextAppointment.type] ?? nextAppointment.type);
        if (nextAppointment.mode) parts.push(MODE_LABEL[nextAppointment.mode] ?? nextAppointment.mode);
        if (nextAppointment.endsAt) {
            const mins = Math.round((new Date(nextAppointment.endsAt).getTime() - new Date(nextAppointment.startsAt).getTime()) / 60000);
            if (mins > 0) parts.push(`${mins} min`);
        }
        nextMeta = parts.join(" · ");
    }

    return (
        <div className="pd-page">
            <AutoRefresh seconds={30} />

            <header className="pd-greet">
                <span className="pd-greet-hello only-phone">{greeting}</span>
                <h1>
                    <span className="only-phone">{firstName}</span>
                    <span className="only-desktop">{greeting}, {firstName}</span>
                </h1>
            </header>

            {nextAppointment ? (
                <section className="pd-next" aria-labelledby="pd-next-title">
                    <div id="pd-next-title" className="pd-next-label">Your next session</div>
                    <div className="pd-next-when">
                        {whenLabel(nextAppointment.startsAt)} with {nextAppointment.physio.user.name}
                    </div>
                    {nextMeta && <div className="pd-next-meta">{nextMeta}</div>}
                    {sessionJoinState(nextAppointment).joinable ? (
                        <Link href={`/app/session/${nextAppointment.id}`} className="pd-btn pd-btn-primary">
                            <JoinIcon mode={nextAppointment.mode} />
                            Join session
                        </Link>
                    ) : (
                        <div className="pd-next-meta">You can join {JOIN_WINDOW_MIN} minutes before it starts.</div>
                    )}
                </section>
            ) : null}

            {/* Profile incomplete nudge: client-rendered so it always reflects current data */}
            <ProfileCompleteNudge />

            {/* Find a specialist: stacked on phones, side by side on desktop */}
            <div className="pd-find">
                <section className="pd-card pd-find-card">
                    {hasSpecialist ? (
                        <>
                            <h2>New problem?</h2>
                            <p>Start a new intake to tell us about it. Afterwards you can book with your current specialist or choose a new one.</p>
                            <Link href="/app/intake/complaint" className="pd-btn pd-btn-primary">Start new intake</Link>
                        </>
                    ) : (
                        <>
                            <h2>Find your specialist</h2>
                            <p>Answer a few short questions about what you are feeling. It only takes a few minutes and matches you to the right specialist.</p>
                            <Link href="/app/intake/complaint" className="pd-btn pd-btn-primary">Start my intake</Link>
                        </>
                    )}
                </section>
                <section className="pd-card pd-find-card">
                    <h2>Browse everyone</h2>
                    <p>Filter by discipline, language and availability.</p>
                    <Link href="/app/physios" className="pd-btn pd-btn-outline">Browse specialists</Link>
                </section>
            </div>

            {/* Today's tasks */}
            {today.total > 0 ? (
                <section className="pd-card">
                    <div className="pd-row">
                        <h2>Today&apos;s tasks</h2>
                        <span className="pd-chip">{today.doneToday} of {today.total} done</span>
                    </div>
                    <div className="pd-bar" role="progressbar" aria-label="Today's exercises" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                        <div style={{ width: `${pct}%` }} />
                    </div>
                    <Link href="/app/plan" className="pd-link">Open exercises</Link>
                </section>
            ) : (
                <section className="pd-card">
                    <h2>My plan</h2>
                    <p>View your exercise programme assigned by your professional.</p>
                    <Link href="/app/plan" className="pd-link">Open plan</Link>
                </section>
            )}

            {today.streak > 0 && (
                <section className="pd-card">
                    <div className="pd-muted">Streak</div>
                    <div className="pd-streak">{today.streak} day{today.streak === 1 ? "" : "s"} in a row</div>
                </section>
            )}

            {/* My specialists */}
            {hasSpecialist && (
                <section aria-labelledby="pd-spec-title">
                    <h2 id="pd-spec-title" className="pd-section-title">My specialist{specialists.length > 1 ? "s" : ""}</h2>
                    <div className="pd-spec-list">
                        {specialists.map((s) => (
                            <div key={s.physio.userId} className="pd-card">
                                <div className="pd-spec-head">
                                    <div className="pd-avatar">
                                        {s.physio.photoUrl
                                            ? <img src={s.physio.photoUrl} alt="" />
                                            : s.physio.user.name.charAt(0).toUpperCase()}
                                    </div>
                                    <div>
                                        <div className="pd-spec-name">{s.physio.user.name}</div>
                                        <div className="pd-muted">{DISCIPLINE_LABELS[s.physio.discipline] ?? s.physio.discipline}</div>
                                    </div>
                                </div>

                                {s.activePackage && (
                                    <div className="pd-package">
                                        Package: {s.activePackage.remaining} of {s.activePackage.size} sessions remaining
                                        {" · "}expires {new Date(s.activePackage.expiresAt).toLocaleDateString("en-NG", { day: "numeric", month: "short", timeZone: LAGOS })}
                                    </div>
                                )}

                                {s.nextAvailableSlot && (
                                    <div className="pd-muted">
                                        Next available: {new Date(s.nextAvailableSlot).toLocaleString("en-NG", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: LAGOS })}
                                    </div>
                                )}

                                <div className="pd-spec-actions">
                                    <Link href={`/app/book/${s.physio.userId}/followup`} className="pd-btn pd-btn-navy">Book follow-up</Link>
                                    <Link href={`/app/book/express/${s.physio.userId}`} className="pd-btn pd-btn-teal">Express session</Link>
                                    <Link href={`/app/packages/buy/${s.physio.userId}`} className="pd-btn pd-btn-outline">View packages</Link>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}
