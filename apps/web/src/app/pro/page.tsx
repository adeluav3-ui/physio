import Link from "next/link";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/session";
import { apiFetch } from "@/lib/api";
import { isExperienceIncomplete } from "@/lib/experience";
import MessagePatientButton from "@/components/message-patient-button";
import { JOIN_WINDOW_MIN, OFF_TRACK_DAYS, sessionJoinState } from "@physio/shared";
import AutoRefresh from "@/components/auto-refresh";

type OffTrackPatient = {
    patientId: string; name: string; lastLoggedOn: string | null; planStartedOn: string; daysSince: number;
};

/** "Last logged 4 days ago" / "Nothing logged since the plan started 5 days ago" */
function offTrackReason(p: OffTrackPatient): string {
    const days = `${p.daysSince} day${p.daysSince === 1 ? "" : "s"}`;
    return p.lastLoggedOn
        ? `Last logged ${days} ago`
        : `Nothing logged since the plan started ${days} ago`;
}

type Appointment = {
    id: string; startsAt: string; endsAt?: string; status: string;
    patient: { user: { name: string } };
    mode?: string; type?: string;
};

const MODE_LABEL: Record<string, string> = {
    VIDEO: "Video", AUDIO: "Audio", CHAT: "Chat", HOME: "Home visit",
};

const TYPE_LABEL: Record<string, string> = {
    ASSESSMENT: "Assessment", FOLLOW_UP: "Follow-up", FIRST_CONSULT: "First consultation",
};

function greeting() {
    // The server runs on UTC; greet by the time in Lagos.
    const h = Number(new Date().toLocaleString("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Africa/Lagos" }));
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
}

function fmtTime(iso: string) {
    return new Date(iso).toLocaleTimeString("en-NG", {
        hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos",
    });
}

function fmtRelDate(iso: string) {
    const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
    if (days === 0) return "Today";
    if (days === 1) return "Yesterday";
    return `${days} days ago`;
}

function apptChip(a: Appointment): { label: string; cls: string; showJoin: boolean } {
    const j = sessionJoinState(a);
    return { label: j.label, cls: j.joinable ? "chip ok" : "chip", showJoin: j.joinable };
}

const IC_VIDEO = (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/>
        <rect x="2" y="6" width="14" height="12" rx="2"/>
    </svg>
);

export default async function ProHome() {
    const user = await requireSession(["PHYSIO"]);

    let experienceMissing = false;
    try {
        const profile = await apiFetch<{ licenceStatus: string } & Parameters<typeof isExperienceIncomplete>[0]>("/physios/me");
        experienceMissing = isExperienceIncomplete(profile);
        if (profile.licenceStatus !== "VERIFIED") {
            redirect(
                profile.licenceStatus === "REJECTED" || profile.licenceStatus === "EXPIRED"
                    ? "/pro/onboarding/apply"
                    : "/pro/onboarding/pending",
            );
        }
    } catch (err) {
        if ((err as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) throw err;
        redirect("/pro/onboarding/apply");
    }

    let today: Appointment[] = [];
    let nextAppt: Appointment | null = null;
    let unsignedNotes: Appointment[] = [];

    try {
        const appointments = await apiFetch<Appointment[]>("/booking/appointments");
        const now = new Date();
        today = appointments
            .filter(a => ["CONFIRMED", "IN_PROGRESS"].includes(a.status) && new Date(a.startsAt).toDateString() === now.toDateString() && (!a.endsAt || new Date(a.endsAt) > now))
            .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
        // The session happening now (e.g. an express booking) or the next one to come.
        nextAppt = appointments
            .filter(a => sessionJoinState(a, now).live)
            .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0] ?? null;
        unsignedNotes = appointments
            .filter(a => a.status === "COMPLETED" && a.endsAt && new Date(a.endsAt) < now)
            .sort((a, b) => b.startsAt.localeCompare(a.startsAt))
            .slice(0, 5);
    } catch { /* empty */ }

    let offTrack: OffTrackPatient[] | null = null;
    try {
        offTrack = await apiFetch<OffTrackPatient[]>("/programs/off-track");
    } catch { /* shown as "—" */ }

    const noteCount = unsignedNotes.length;
    const firstName = user.name.split(" ")[0];

    // ── Shared: Next session card ────────────────────────────────────────────
    const nextSessionCard = nextAppt ? (
        <div className="card" style={{ padding: 16, borderColor: "#9bd48a", background: "#f1faee" }}>
            <div style={{ font: "600 13px 'Figtree',sans-serif", color: "#0f5a08", marginBottom: 4 }}>
                Next session
            </div>
            <div style={{ font: "700 18px 'Figtree',sans-serif", color: "#022449", marginTop: 4 }}>
                {nextAppt.patient.user.name} · {fmtTime(nextAppt.startsAt)}
            </div>
            <div style={{ font: "400 14px 'Figtree',sans-serif", color: "#4f6478", margin: "4px 0 14px" }}>
                {nextAppt.type ? (TYPE_LABEL[nextAppt.type] ?? nextAppt.type) : "Session"}
                {nextAppt.mode ? ` · ${MODE_LABEL[nextAppt.mode] ?? nextAppt.mode}` : ""}
            </div>
            {sessionJoinState(nextAppt).joinable ? (
                <Link href={`/pro/session/${nextAppt.id}`} className="btn"
                    style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 48 }}>
                    {IC_VIDEO} Join session
                </Link>
            ) : (
                <div style={{ font: "500 14px 'Figtree',sans-serif", color: "#4f6478" }}>
                    You can join {JOIN_WINDOW_MIN} minutes before it starts.
                </div>
            )}
        </div>
    ) : (
        <div className="card" style={{ padding: 16, borderColor: "#9bd48a", background: "#f1faee" }}>
            <div style={{ font: "600 13px 'Figtree',sans-serif", color: "#0f5a08", marginBottom: 4 }}>Next session</div>
            <div style={{ font: "400 14px 'Figtree',sans-serif", color: "#4f6478" }}>No upcoming sessions.</div>
        </div>
    );

    // ── Shared: Notes to sign card ───────────────────────────────────────────
    const notesToSignCard = noteCount > 0 ? (
        <div className="card" style={{ padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                <div style={{ font: "700 16px 'Figtree',sans-serif", color: "#022449" }}>Notes to sign</div>
                <Link href="/pro/appointments" style={{ font: "600 13px 'Figtree',sans-serif", color: "#1b7d0e", textDecoration: "none" }}>View all</Link>
            </div>
            {unsignedNotes.slice(0, 3).map((n, i) => (
                <Link key={n.id} href={`/pro/session/${n.id}/note`} className="row"
                    style={{ borderTop: i === 0 ? "none" : undefined, paddingTop: i === 0 ? 8 : 12, textDecoration: "none" }}>
                    <span style={{ flex: 1, font: "500 15px 'Figtree',sans-serif", color: "#022449" }}>
                        {n.patient.user.name}
                    </span>
                    <span className="chip warn" style={{ flexShrink: 0 }}>{fmtRelDate(n.startsAt)}</span>
                </Link>
            ))}
            {noteCount > 3 && (
                <div style={{ font: "400 13px 'Figtree',sans-serif", color: "#4f6478", marginTop: 8 }}>
                    +{noteCount - 3} more
                </div>
            )}
        </div>
    ) : null;

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <AutoRefresh />

            {/* Greeting */}
            <div>
                <div style={{ font: "400 14px 'Figtree',sans-serif", color: "#4f6478" }}>{greeting()}</div>
                <h1 style={{ font: "700 22px 'Figtree',sans-serif", margin: "2px 0 0", color: "#022449" }}>
                    {firstName}
                </h1>
            </div>

            {experienceMissing && (
                <Link href="/pro/profile?complete=1" style={{ display: "block", textDecoration: "none", background: "#fff7e6", border: "1px solid #fcd34d", borderRadius: 14, padding: "14px 16px" }}>
                    <div style={{ font: "700 15px 'Figtree',sans-serif", color: "#7a4f00" }}>Complete your profile</div>
                    <div style={{ font: "400 14px/1.5 'Figtree',sans-serif", color: "#7a4f00", marginTop: 4 }}>
                        Add your years of experience and current practice status. Tap here to update your profile →
                    </div>
                </Link>
            )}

            {/* Mobile: Next session card — hidden on desktop */}
            <div className="md:hidden">{nextSessionCard}</div>

            {/* Stats row: 3 on mobile, 4 on desktop */}
            <div style={{ display: "flex", gap: 10 }}>
                {[
                    { label: "Today",         value: String(today.length) },
                    { label: "Notes to sign", value: String(noteCount)    },
                    { label: "Off track",     value: offTrack ? String(offTrack.length) : "—" },
                ].map(s => (
                    <div key={s.label} className="card" style={{ flex: 1, minWidth: 0, padding: "14px 12px" }}>
                        <div style={{ font: "600 12px 'Figtree',sans-serif", color: "#4f6478", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {s.label}
                        </div>
                        <div style={{ font: "700 24px 'Figtree',sans-serif", marginTop: 4, color: "#022449" }}>
                            {s.value}
                        </div>
                    </div>
                ))}
                {/* Wallet — desktop only (4th stat) */}
                <div className="card hidden md:block" style={{ flex: 1, minWidth: 0, padding: "14px 12px" }}>
                    <div style={{ font: "600 12px 'Figtree',sans-serif", color: "#4f6478" }}>Wallet</div>
                    <div style={{ font: "700 24px 'Figtree',sans-serif", marginTop: 4, color: "#022449" }}>—</div>
                </div>
            </div>

            {/* Patients who have stopped logging their home exercises */}
            {offTrack && offTrack.length > 0 && (
                <div className="card" style={{ padding: "4px 16px 12px" }}>
                    <div style={{ padding: "14px 0 2px", display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                        <span style={{ font: "700 17px 'Figtree',sans-serif", color: "#022449" }}>Patients off track</span>
                        <span style={{ font: "400 13px 'Figtree',sans-serif", color: "#4f6478" }}>
                            No exercises or tasks logged for {OFF_TRACK_DAYS}+ days
                        </span>
                    </div>
                    {offTrack.map(p => (
                        <div key={p.patientId} className="row" style={{ padding: "12px 0", borderTop: "1px solid #eef3f8", gap: 10, flexWrap: "wrap" }}>
                            <div style={{ flex: "1 1 180px", minWidth: 0 }}>
                                <Link href={`/pro/patients/${p.patientId}`}
                                    style={{ font: "600 15px 'Figtree',sans-serif", color: "#022449", textDecoration: "none" }}>
                                    {p.name}
                                </Link>
                                <div style={{ font: "400 13px 'Figtree',sans-serif", color: "#4f6478", marginTop: 2 }}>
                                    {offTrackReason(p)}
                                </div>
                            </div>
                            <span className="chip warn" style={{ flexShrink: 0 }}>Off track</span>
                            <MessagePatientButton patientId={p.patientId} />
                        </div>
                    ))}
                </div>
            )}

            {/* Lower section: Today list + desktop right column */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>

                {/* Today list */}
                <div className="card" style={{ flex: "999 1 300px", padding: "4px 16px 16px" }}>
                    <div style={{ font: "700 17px 'Figtree',sans-serif", color: "#022449", padding: "14px 0 4px" }}>
                        Today
                    </div>
                    {today.length === 0 ? (
                        <div style={{ font: "400 14px 'Figtree',sans-serif", color: "#4f6478", padding: "8px 0 12px" }}>
                            No sessions today.{" "}
                            <Link href="/pro/appointments" style={{ color: "#1b7d0e", textDecoration: "underline" }}>
                                View schedule
                            </Link>
                        </div>
                    ) : (
                        today.map(a => {
                            const { label, cls, showJoin } = apptChip(a);
                            return (
                                <div key={a.id} className="row" style={{ flexWrap: "nowrap", padding: "12px 0" }}>
                                    <div style={{ width: 52, font: "700 15px 'Figtree',sans-serif", flexShrink: 0, color: "#022449" }}>
                                        {fmtTime(a.startsAt)}
                                    </div>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ font: "600 15px 'Figtree',sans-serif", color: "#022449", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                            {a.patient.user.name}
                                        </div>
                                        <div style={{ font: "400 13px 'Figtree',sans-serif", color: "#4f6478" }}>
                                            {a.type ? (TYPE_LABEL[a.type] ?? a.type) : "Session"}
                                            {a.mode ? ` · ${MODE_LABEL[a.mode] ?? a.mode}` : ""}
                                        </div>
                                    </div>
                                    {showJoin ? (
                                        <Link href={`/pro/session/${a.id}`} className="btn"
                                            style={{ flexShrink: 0, minHeight: 44, fontSize: 13, padding: "0 14px" }}>
                                            Join
                                        </Link>
                                    ) : (
                                        <span className={cls} style={{ flexShrink: 0 }}>{label}</span>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>

                {/* Desktop right column: Next session + Notes to sign */}
                <div className="hidden md:flex" style={{ flex: "0 0 320px", flexDirection: "column", gap: 16 }}>
                    {nextSessionCard}
                    {notesToSignCard}
                </div>
            </div>
        </div>
    );
}
